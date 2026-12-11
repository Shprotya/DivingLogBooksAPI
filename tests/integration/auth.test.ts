import request from 'supertest';
import { app } from '../../src/app';
import { API_PREFIX } from '../../src/config/env';
import { UserModel } from '../../src/models/user_model';
import { RefreshTokenModel } from '../../src/models/refresh_token_model';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../src/config/env';

// The database connection is opened and closed in tests/setup.ts

const BASE = `${API_PREFIX}/auth`;

const validUser = () => ({
    name: 'Test Diver',
    email: 'diver@example.com',
    password: 'a long dive password',
});

beforeAll(async () => {
    // Make sure the unique index on email exists before the duplicate test runs
    await UserModel.init();
});

beforeEach(async () => {
    await UserModel.deleteMany({});
    await RefreshTokenModel.deleteMany({});
});

afterAll(async () => {
    await UserModel.deleteMany({});
    await RefreshTokenModel.deleteMany({});
});

describe(`POST ${BASE}/register`, () => {
    it('creates a user and never returns the password or hash (201)', async () => {
        const res = await request(app).post(`${BASE}/register`).send(validUser());

        expect(res.status).toBe(201);
        expect(res.body).toMatchObject({ name: 'Test Diver', email: 'diver@example.com' });
        expect(res.body._id).toBeDefined();
        expect(res.body.password).toBeUndefined();
        expect(res.body.passwordHash).toBeUndefined();
    });

    it('stores an Argon2id hash, not the password', async () => {
        await request(app).post(`${BASE}/register`).send(validUser());

        const user = await UserModel.findOne({ email: 'diver@example.com' }).select('+passwordHash');
        expect(user!.passwordHash).toMatch(/^\$argon2id\$/);
        expect(user!.passwordHash).not.toContain('a long dive password');
    });

    it('stores the email trimmed and in lowercase', async () => {
        const res = await request(app)
            .post(`${BASE}/register`)
            .send({ ...validUser(), email: '  Diver@Example.COM ' });

        expect(res.status).toBe(201);
        expect(res.body.email).toBe('diver@example.com');
    });

    it('rejects an email that already exists, ignoring case (409)', async () => {
        await request(app).post(`${BASE}/register`).send(validUser());
        const res = await request(app)
            .post(`${BASE}/register`)
            .send({ ...validUser(), email: 'DIVER@example.com' });

        expect(res.status).toBe(409);
        expect(res.body.error).toBe('UserAlreadyExistsError');
    });

    it('rejects an invalid email (400)', async () => {
        const res = await request(app).post(`${BASE}/register`).send({ ...validUser(), email: 'not-an-email' });

        expect(res.status).toBe(400);
        expect(res.body.errors[0].path).toEqual(['body', 'email']);
    });

    it('rejects a password shorter than 8 characters (400)', async () => {
        const res = await request(app).post(`${BASE}/register`).send({ ...validUser(), password: 'short' });

        expect(res.status).toBe(400);
        expect(res.body.errors[0].path).toEqual(['body', 'password']);
    });
});

describe(`POST ${BASE}/login`, () => {
    beforeEach(async () => {
        await request(app).post(`${BASE}/register`).send(validUser());
    });

    it('returns a signed JWT for the right password (200)', async () => {
        const res = await request(app)
            .post(`${BASE}/login`)
            .send({ email: 'diver@example.com', password: 'a long dive password' });

        expect(res.status).toBe(200);
        expect(typeof res.body.token).toBe('string');

        // decode only reads the payload (no secret needed), which is why nothing secret goes in it
        const payload = jwt.decode(res.body.token) as jwt.JwtPayload;
        expect(payload.email).toBe('diver@example.com');
        expect(payload.name).toBe('Test Diver');
        expect(payload.sub).toBeDefined();
        expect(payload.exp).toBeGreaterThan(payload.iat!);
        expect(payload.passwordHash).toBeUndefined();
    });

    it('accepts the email in any case', async () => {
        const res = await request(app)
            .post(`${BASE}/login`)
            .send({ email: 'DIVER@Example.com', password: 'a long dive password' });

        expect(res.status).toBe(200);
    });

    it('rejects a wrong password with a general message (401)', async () => {
        const res = await request(app)
            .post(`${BASE}/login`)
            .send({ email: 'diver@example.com', password: 'wrong password' });

        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Invalid email or password');
        expect(res.body.token).toBeUndefined();
    });

    it('gives the same 401 for an email that does not exist', async () => {
        const res = await request(app)
            .post(`${BASE}/login`)
            .send({ email: 'nobody@example.com', password: 'a long dive password' });

        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Invalid email or password');
    });

    it('rejects a missing password (400)', async () => {
        const res = await request(app).post(`${BASE}/login`).send({ email: 'diver@example.com' });

        expect(res.status).toBe(400);
    });
});

describe(`GET ${BASE}/me (protected by authenticateJWT)`, () => {
    let token: string;
    let userId: string;

    beforeEach(async () => {
        const reg = await request(app).post(`${BASE}/register`).send(validUser());
        userId = reg.body._id;
        const login = await request(app)
            .post(`${BASE}/login`)
            .send({ email: 'diver@example.com', password: 'a long dive password' });
        token = login.body.token;
    });

    it('returns the logged-in user with a valid token (200)', async () => {
        const res = await request(app).get(`${BASE}/me`).set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ _id: userId, name: 'Test Diver', email: 'diver@example.com' });
    });

    it('rejects a request with no token (401)', async () => {
        const res = await request(app).get(`${BASE}/me`);

        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Missing or invalid Authorization header');
    });

    it('rejects a header without "Bearer " (401)', async () => {
        const res = await request(app).get(`${BASE}/me`).set('Authorization', token);

        expect(res.status).toBe(401);
    });

    it('rejects a token signed with a different secret (401)', async () => {
        const forged = jwt.sign({ sub: userId, email: 'diver@example.com', name: 'x' }, 'not the real secret, but 32+ chars long');
        const res = await request(app).get(`${BASE}/me`).set('Authorization', `Bearer ${forged}`);

        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Invalid or expired token');
    });

    it('rejects an expired token (401)', async () => {
        const expired = jwt.sign({ sub: userId, email: 'diver@example.com', name: 'x' }, env.jwtSecret, {
            expiresIn: -10, // expired 10 seconds ago
        });
        const res = await request(app).get(`${BASE}/me`).set('Authorization', `Bearer ${expired}`);

        expect(res.status).toBe(401);
        expect(res.body.message).toBe('Invalid or expired token');
    });

    it('rejects a valid token whose user has been deleted (401)', async () => {
        await UserModel.deleteMany({});
        const res = await request(app).get(`${BASE}/me`).set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(401);
    });
});

describe(`POST ${BASE}/login: refresh token cookie`, () => {
    beforeEach(async () => {
        await request(app).post(`${BASE}/register`).send(validUser());
    });

    const login = () =>
        request(app).post(`${BASE}/login`).send({ email: 'diver@example.com', password: 'a long dive password' });

    it('sets an httpOnly refreshToken cookie limited to the auth path', async () => {
        const res = await login();

        const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0];
        expect(cookie).toMatch(/^refreshToken=/);
        expect(cookie).toContain('HttpOnly');
        expect(cookie).toContain(`Path=${API_PREFIX}/auth`);
        expect(cookie).toContain('SameSite=Strict');
        expect(cookie).toContain('Max-Age=');
    });

    it('still returns the access token in the body, not the refresh token', async () => {
        const res = await login();

        expect(typeof res.body.token).toBe('string');
        expect(res.body.refreshToken).toBeUndefined();
    });

    it('stores only a SHA-256 hash of the refresh token, with an expiry date', async () => {
        const res = await login();
        const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0];
        const rawToken = cookie.split(';')[0].split('=')[1];

        const stored = await RefreshTokenModel.findOne({});
        expect(stored!.tokenHash).toBe(crypto.createHash('sha256').update(rawToken).digest('hex'));
        expect(stored!.tokenHash).not.toBe(rawToken);
        expect(stored!.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('creates one stored token per login (one per browser or device)', async () => {
        await login();
        await login();

        expect(await RefreshTokenModel.countDocuments()).toBe(2);
    });
});

// Takes "refreshToken=abc; Path=...; HttpOnly" from Set-Cookie and returns "refreshToken=abc",
// which is what a browser would send back in its Cookie header
const cookieFrom = (res: request.Response) =>
    ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0].split(';')[0];

describe(`POST ${BASE}/refresh and ${BASE}/logout`, () => {
    let cookie: string;

    beforeEach(async () => {
        await request(app).post(`${BASE}/register`).send(validUser());
        const login = await request(app)
            .post(`${BASE}/login`)
            .send({ email: 'diver@example.com', password: 'a long dive password' });
        cookie = cookieFrom(login);
    });

    it('swaps the cookie for a new access token and a NEW cookie (200)', async () => {
        const res = await request(app).post(`${BASE}/refresh`).set('Cookie', cookie);

        expect(res.status).toBe(200);
        expect(typeof res.body.token).toBe('string');
        expect(cookieFrom(res)).not.toBe(cookie);

        // the new access token works on a protected route
        const me = await request(app).get(`${BASE}/me`).set('Authorization', `Bearer ${res.body.token}`);
        expect(me.status).toBe(200);
    });

    it('rotates: the old cookie stops working once it has been used (401)', async () => {
        await request(app).post(`${BASE}/refresh`).set('Cookie', cookie);
        const reuse = await request(app).post(`${BASE}/refresh`).set('Cookie', cookie);

        expect(reuse.status).toBe(401);
        // and the browser is told to delete the bad cookie
        expect(([] as string[]).concat(reuse.headers['set-cookie'] ?? [])[0]).toMatch(/^refreshToken=;/);
    });

    it('the new cookie can be used for the next refresh', async () => {
        const first = await request(app).post(`${BASE}/refresh`).set('Cookie', cookie);
        const second = await request(app).post(`${BASE}/refresh`).set('Cookie', cookieFrom(first));

        expect(second.status).toBe(200);
    });

    it('rejects a request with no cookie (401)', async () => {
        const res = await request(app).post(`${BASE}/refresh`);

        expect(res.status).toBe(401);
        expect(res.body.message).toBe('No refresh token');
    });

    it('rejects a made-up cookie (401)', async () => {
        const res = await request(app).post(`${BASE}/refresh`).set('Cookie', 'refreshToken=made-up-value');

        expect(res.status).toBe(401);
    });

    it('rejects an expired token even before MongoDB has removed it (401)', async () => {
        await RefreshTokenModel.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
        const res = await request(app).post(`${BASE}/refresh`).set('Cookie', cookie);

        expect(res.status).toBe(401);
    });

    it('logout deletes the stored token and clears the cookie (204)', async () => {
        const res = await request(app).post(`${BASE}/logout`).set('Cookie', cookie);

        expect(res.status).toBe(204);
        expect(await RefreshTokenModel.countDocuments()).toBe(0);
        const cleared = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0];
        expect(cleared).toMatch(/^refreshToken=;/);
        expect(cleared).toContain(`Path=${API_PREFIX}/auth`);
    });

    it('after logout the cookie can no longer be used to refresh (401)', async () => {
        await request(app).post(`${BASE}/logout`).set('Cookie', cookie);
        const res = await request(app).post(`${BASE}/refresh`).set('Cookie', cookie);

        expect(res.status).toBe(401);
    });

    it('logout with no cookie still succeeds (204)', async () => {
        const res = await request(app).post(`${BASE}/logout`);

        expect(res.status).toBe(204);
    });
});
