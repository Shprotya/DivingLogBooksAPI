import request from 'supertest';
import { app } from '../../src/app';
import { API_PREFIX } from '../../src/config/env';
import { UserModel } from '../../src/models/user_model';
import jwt from 'jsonwebtoken';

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
});

afterAll(async () => {
    await UserModel.deleteMany({});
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
