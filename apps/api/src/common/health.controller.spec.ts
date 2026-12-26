import { HealthController } from './health.controller';

describe('HealthController', () => {
  const originalAppEnv = process.env.APP_ENV;

  afterEach(() => {
    if (originalAppEnv === undefined) {
      delete process.env.APP_ENV;
    } else {
      process.env.APP_ENV = originalAppEnv;
    }
  });

  it('returns ok status and service metadata in development by default', () => {
    delete process.env.APP_ENV;
    const controller = new HealthController();
    const res = controller.getHealth();

    expect(res.status).toBe('ok');
    expect(res.service).toBe('g-health-api');
    expect(res.version).toBe('0.1.0');
    expect(res.environment).toBe('development');
    expect(Number.isNaN(Date.parse(res.timestamp))).toBe(false);
  });

  it('reflects staging and production APP_ENV values', () => {
    const controller = new HealthController();

    process.env.APP_ENV = 'staging';
    expect(controller.getHealth().environment).toBe('staging');

    process.env.APP_ENV = 'production';
    expect(controller.getHealth().environment).toBe('production');
  });

  it('falls back to development for unrecognized APP_ENV values', () => {
    process.env.APP_ENV = 'unknown-env';
    const controller = new HealthController();
    expect(controller.getHealth().environment).toBe('development');
  });
});
