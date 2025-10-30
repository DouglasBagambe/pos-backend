import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as ldap from 'ldapjs';

@Injectable()
export class LdapService {
  private readonly logger = new Logger(LdapService.name);

  private readonly url: string;
  private readonly bindDN: string;
  private readonly bindPassword: string;
  private readonly baseDN: string;
  private readonly searchFilter: string;

  constructor(private readonly configService: ConfigService) {
    this.url = this.configService.get<string>('LDAP_URL');
    this.bindDN = this.configService.get<string>('LDAP_BIND_DN');
    this.bindPassword = this.configService.get<string>('LDAP_PASSWORD');
    this.baseDN = this.configService.get<string>('LDAP_BASE_DN');
    this.searchFilter = this.configService.get<string>('LDAP_SEARCH_FILTER') || '(mail={{email}})';
  }

  async authenticate(email: string, password: string): Promise<any> {
    if (!email || !password) {
      throw new UnauthorizedException('Email and password must be provided');
    }
    const client = ldap.createClient({
      url: this.url,
      reconnect: true,
      timeout: 5000,
      connectTimeout: 5000,
      tlsOptions: {
        rejectUnauthorized: false, // Use true in production with trusted certs
      },
    });

    const bind = (dn: string, pw: string): Promise<void> =>
      new Promise((resolve, reject) => {
        client.bind(dn, pw, err => {
          if (err) return reject(err);
          resolve();
        });
      });

    const search = (base: string, options: ldap.SearchOptions): Promise<any[]> =>
      new Promise((resolve, reject) => {
        client.search(base, options, (err, res) => {
          if (err) return reject(err);

          const entries: any[] = [];
          res.on('searchEntry', entry => {
            const obj: any = { dn: entry.dn };
            entry.attributes.forEach(attr => {
              obj[attr.type] = attr.vals.length > 1 ? attr.vals : attr.vals[0];
            });
            entries.push(obj);
          });
          res.on('error', err => reject(err));
          res.on('end', () => resolve(entries));
        });
      });

    try {
      this.logger.debug(`Connecting to LDAP: ${this.url}`);
      await bind(this.bindDN, this.bindPassword);
      
      this.logger.debug('Service account bind successful.');

      const safeEmail = this.escapeLDAPSpecialChars(email);
      const filter = this.searchFilter.replace('{{email}}', safeEmail);
      this.logger.debug(`LDAP search filter: ${filter}`);

      const users = await search(this.baseDN, {
        scope: 'sub',
        filter,
        attributes: ['dn', 'mail', 'displayName', 'telephoneNumber', 'cn', 'department'],
      });

      if (users.length === 0) {
        throw new UnauthorizedException('User not found in LDAP directory');
      }

      const user = users[0];
      this.logger.debug(`User found: ${JSON.stringify(user, null, 2)}`);

      await bind(user.dn, password);
      this.logger.debug('User credentials verified (bind successful)');

      return {
        dn: user.dn,
        email: user.mail,
        name: user.displayName || user.cn,
        phoneNumber: user.telephoneNumber,
        department: user.department,
      };
    } catch (err) {
      this.logger.error(`LDAP authentication failed: ${err.message}`);
      throw new UnauthorizedException('LDAP authentication failed: ' + err.message);
    } finally {
      client.unbind();
    }
  }

  private escapeLDAPSpecialChars(value: string): string {
    return value.replace(/[\*\(\)\\]/g, char => '\\' + char);
  }
}
