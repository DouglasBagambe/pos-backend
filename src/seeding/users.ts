import { AuthProvider, UserRole } from 'src/commons/shared/enums/user.enums';
export const users = [
  {
    firstname: 'Joseph',
    lastname: 'Balikuddembe',
    email: 'baliksjosay@gmail.com',
    username: 'baliks.admin',
    password: 'password123',
    phoneNumber: '256789172797',
    roles: [UserRole.SUPER_ADMIN],
    authProvider: AuthProvider.LOCAL,
  },
];
