const SERVER_ADDRESS_KEY = 'communasync_server_address';

export const getServerAddress = (): string | null => {
  return localStorage.getItem(SERVER_ADDRESS_KEY);
};

export const setServerAddress = (address: string): void => {
  localStorage.setItem(SERVER_ADDRESS_KEY, address);
};

/**
 * Validates the format of the server address.
 * A basic check for http/https protocol.
 */
export const isValidServerAddress = (address: string): boolean => {
  try {
    const url = new URL(address);
    return url.protocol === 'http:' || url.protocol === 'https-';
  } catch (error) {
    return false;
  }
};
