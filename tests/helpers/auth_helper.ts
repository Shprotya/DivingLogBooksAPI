import request from 'supertest';
import { app } from '../../src/app';
import { API_PREFIX } from '../../src/config/env';

// A user that exists only in the test database
export const TEST_USER = {
    name: 'Helper Diver',
    email: 'helper.diver@example.com',
    password: 'helper dive password',
};

// Registers the test user (a 409 is fine: it already exists) and logs in.
// Returns an access token for the protected routes.
export async function getTestToken(user = TEST_USER): Promise<string> {
    await request(app).post(`${API_PREFIX}/auth/register`).send(user);
    const res = await request(app)
        .post(`${API_PREFIX}/auth/login`)
        .send({ email: user.email, password: user.password });

    if (res.status !== 200) {
        throw new Error(`Test login failed: ${res.status} ${JSON.stringify(res.body)}`);
    }
    return res.body.token;
}

// Same as request(app), but every request carries "Authorization: Bearer <token>".
// Use it like: api.get(url), api.post(url).send(body)
export function authedApi(token: string) {
    const auth = `Bearer ${token}`;
    return {
        get: (url: string) => request(app).get(url).set('Authorization', auth),
        post: (url: string) => request(app).post(url).set('Authorization', auth),
        put: (url: string) => request(app).put(url).set('Authorization', auth),
        delete: (url: string) => request(app).delete(url).set('Authorization', auth),
    };
}
