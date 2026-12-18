// One place for the test database's address, shared by the Vitest config, the global setup and
// the helpers. A fixed port keeps the address known to the environment validation.
export const TEST_DATABASE_PORT = 55439;
export const TEST_DATABASE_URL = `postgres://postgres@127.0.0.1:${TEST_DATABASE_PORT}/postgres?sslmode=disable`;
