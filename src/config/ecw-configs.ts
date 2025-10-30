const isDev = process.env.NODE_ENV === 'development';

const getConfig = (key: string, defaultValue = undefined) => {
  const value = process.env[key];
  if (value === undefined && defaultValue === undefined) {
    throw new Error(`Environment variable ${key} is required`);
  }
  return value || defaultValue;
};

function createApiConfig(prodUrlKey, devUrlKey, prodAPIKeyKey, devAPIKeyKey) {
  return {
    prodUrl: getConfig(prodUrlKey),
    devUrl: getConfig(devUrlKey),
    prodAPIKey: getConfig(prodAPIKeyKey),
    devAPIKey: getConfig(devAPIKeyKey),
    get apiKey() {
      return isDev ? this.devAPIKey : this.prodAPIKey;
    },
    get baseUrl() {
      return isDev ? this.devUrl : this.prodUrl;
    },
  };
}

function createAuthConfig(prodUrlKey, devUrlKey, prodAuthKey, devAuthKey) {
  return {
    prodUrl: getConfig(prodUrlKey),
    devUrl: getConfig(devUrlKey),
    prodAuth: getConfig(prodAuthKey),
    devAuth: getConfig(devAuthKey),
    get auth() {
      return isDev ? this.devAuth : this.prodAuth;
    },
    // In this case, apiKey and auth are the same.
    get apiKey() {
      return isDev ? this.devAuth : this.prodAuth;
    },
    get baseUrl() {
      return isDev ? this.devUrl : this.prodUrl;
    },
  };
}

export const ecwConfig = {
  ecwMiddlewareApp1: createApiConfig(
    'ECW_AB_PROD_URL',
    'ECW_AB_DEV_URL',
    'ECW_AB_PROD_API_KEY',
    'ECW_AB_DEV_API_KEY',
  ),
  ecwMiddlewareApp2: createApiConfig(
    'ECW_AK_PROD_URL',
    'ECW_AK_DEV_URL',
    'ECW_AK_PROD_API_KEY',
    'ECW_AK_DEV_API_KEY',
  ),
  ecwMiddlewareApp3: createAuthConfig(
    'ECW_DK_PROD_URL',
    'ECW_DK_DEV_URL',
    'ECW_DK_PROD_AUTH',
    'ECW_DK_DEV_AUTH',
  ),
};
