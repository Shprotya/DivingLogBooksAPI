import request from 'supertest';
import { app } from '../../src/app';
import { getTestToken, authedApi } from '../helpers/auth_helper';
import { SiteModel, ISite } from '../../src/models/site_model';
import { API_PREFIX } from '../../src/config/env';
import { DiveModel } from '../../src/models/dive_model';
import { Types } from 'mongoose';

// Site checks count EVERY user's dives, so any owner will do here
const anyOwner = new Types.ObjectId();

// A valid site reused across tests
const validSite: ISite = {
    name: 'Test Reef',
    country: 'Ireland',
    maxDepth: 20,
    siteType: 'reef',
    difficulty: 'beginner',
};

// A correctly formatted id that doesn't belong to any site
const missingId = '665000000000000000000000';

// The database connection is opened and closed in tests/setup.ts

const BASE = API_PREFIX;

// Every site and dive route needs a token, so log in once and send it with each request
let api: ReturnType<typeof authedApi>;

beforeAll(async () => {
    api = authedApi(await getTestToken());
});

beforeAll(async () => {
    // Make sure the unique index exists before the duplicate test runs
    await SiteModel.init();
});

beforeEach(async () => {
    // Every test starts with no dives and no sites
    await DiveModel.deleteMany({});
    await SiteModel.deleteMany({});
});

afterAll(async () => {
    await DiveModel.deleteMany({});
    await SiteModel.deleteMany({});
});

describe(`POST ${BASE}/sites`, () => {
    it('creates a site with valid data (201)', async () => {
        const res = await api.post(`${BASE}/sites`).send(validSite);

        expect(res.status).toBe(201);
        expect(res.body._id).toBeDefined();
        expect(res.body.name).toBe('Test Reef');
        expect(res.body.maxDepth).toBe(20);
    });

    it('trims spaces from the name', async () => {
        const res = await api
            .post(`${BASE}/sites`)
            .send({ ...validSite, name: '   Spacey Reef   ' });

        expect(res.status).toBe(201);
        expect(res.body.name).toBe('Spacey Reef');
    });

    it('rejects a site with missing fields (400)', async () => {
        const res = await api.post(`${BASE}/sites`).send({ name: 'Incomplete' });

        expect(res.status).toBe(400);
    });

    it('rejects a depth over 130 m (400)', async () => {
        const res = await api.post(`${BASE}/sites`).send({ ...validSite, maxDepth: 200 });

        expect(res.status).toBe(400);
    });

    it('rejects an invalid site type (400)', async () => {
        const res = await api.post(`${BASE}/sites`).send({ ...validSite, siteType: 'beach' });

        expect(res.status).toBe(400);
    });

    it('rejects a duplicate name in the same country (409)', async () => {
        await api.post(`${BASE}/sites`).send(validSite);
        const res = await api.post(`${BASE}/sites`).send(validSite);

        expect(res.status).toBe(409);
    });

    it('allows the same name in a different country (201)', async () => {
        await api.post(`${BASE}/sites`).send(validSite);
        const res = await api.post(`${BASE}/sites`).send({ ...validSite, country: 'Malta' });

        expect(res.status).toBe(201);
    });
});

describe(`GET ${BASE}/sites`, () => {
    beforeEach(async () => {
        await SiteModel.create([
            { name: 'Shallow Reef', country: 'Ireland', maxDepth: 10, siteType: 'reef', difficulty: 'beginner' },
            { name: 'Deep Wall', country: 'Ireland', maxDepth: 45, siteType: 'wall', difficulty: 'advanced' },
            { name: 'Old Wreck', country: 'Malta', maxDepth: 30, siteType: 'wreck', difficulty: 'intermediate' },
        ]);
    });

    it('returns all sites (200)', async () => {
        const res = await api.get(`${BASE}/sites`);

        expect(res.status).toBe(200);
        expect(res.body).toHaveLength(3);
    });

    it('filters by site type', async () => {
        const res = await api.get(`${BASE}/sites?siteType=wreck`);

        expect(res.status).toBe(200);
        expect(res.body).toHaveLength(1);
        expect(res.body[0].name).toBe('Old Wreck');
    });

    it('filters by country, ignoring case', async () => {
        const res = await api.get(`${BASE}/sites?country=IRELAND`);

        expect(res.status).toBe(200);
        expect(res.body).toHaveLength(2);
    });

    it('combines filters', async () => {
        const res = await api.get(`${BASE}/sites?country=ireland&difficulty=advanced`);

        expect(res.body).toHaveLength(1);
        expect(res.body[0].name).toBe('Deep Wall');
    });

    it('sorts by depth, deepest first', async () => {
        const res = await api.get(`${BASE}/sites?sort=-maxDepth`);

        const depths = res.body.map((site: ISite) => site.maxDepth);
        expect(depths).toEqual([45, 30, 10]);
    });

    it('treats regex characters in country as plain text', async () => {
        const res = await api.get(`${BASE}/sites?country=.*`);

        expect(res.status).toBe(200);
        expect(res.body).toHaveLength(0);
    });
});

describe(`GET ${BASE}/sites/:id`, () => {
    it('returns a site that exists (200)', async () => {
        const site = await SiteModel.create(validSite);
        const res = await api.get(`${BASE}/sites/${site._id}`);

        expect(res.status).toBe(200);
        expect(res.body.name).toBe('Test Reef');
    });

    it('returns 404 for a site that does not exist', async () => {
        const res = await api.get(`${BASE}/sites/${missingId}`);

        expect(res.status).toBe(404);
    });

    it('returns 400 for an invalid id format', async () => {
        const res = await api.get(`${BASE}/sites/abc`);

        expect(res.status).toBe(400);
    });
});

describe(`PUT ${BASE}/sites/:id`, () => {
    it('updates a site that exists (200)', async () => {
        const site = await SiteModel.create(validSite);
        const res = await api
            .put(`${BASE}/sites/${site._id}`)
            .send({ ...validSite, maxDepth: 25, difficulty: 'intermediate' });

        expect(res.status).toBe(200);
        expect(res.body.maxDepth).toBe(25);
        expect(res.body.difficulty).toBe('intermediate');
    });

    it('returns 404 when the site does not exist', async () => {
        const res = await api.put(`${BASE}/sites/${missingId}`).send(validSite);

        expect(res.status).toBe(404);
    });

    it('returns 400 when the data is invalid', async () => {
        const site = await SiteModel.create(validSite);
        const res = await api
            .put(`${BASE}/sites/${site._id}`)
            .send({ ...validSite, maxDepth: -5 });

        expect(res.status).toBe(400);
    });

    it('returns 400 for an invalid id format', async () => {
        const res = await api.put(`${BASE}/sites/abc`).send(validSite);

        expect(res.status).toBe(400);
    });

    it('rejects lowering the depth below a logged dive (409)', async () => {
        const site = await SiteModel.create(validSite); // 20 m
        await DiveModel.create({ owner: anyOwner, date: new Date('2026-05-01'), site: site._id, maxDepth: 16, duration: 40 });

        const res = await api
            .put(`${BASE}/sites/${site._id}`)
            .send({ ...validSite, maxDepth: 10 });

        expect(res.status).toBe(409);
    });

    it('allows lowering the depth to match the deepest dive (200)', async () => {
        const site = await SiteModel.create(validSite);
        await DiveModel.create({ owner: anyOwner, date: new Date('2026-05-01'), site: site._id, maxDepth: 16, duration: 40 });

        const res = await api
            .put(`${BASE}/sites/${site._id}`)
            .send({ ...validSite, maxDepth: 16 });

        expect(res.status).toBe(200);
    });
});

describe(`DELETE ${BASE}/sites/:id`, () => {
    it('deletes a site that exists (204), and it is then gone', async () => {
        const site = await SiteModel.create(validSite);

        const res = await api.delete(`${BASE}/sites/${site._id}`);
        expect(res.status).toBe(204);

        const check = await api.get(`${BASE}/sites/${site._id}`);
        expect(check.status).toBe(404);
    });

    it('returns 404 when the site does not exist', async () => {
        const res = await api.delete(`${BASE}/sites/${missingId}`);

        expect(res.status).toBe(404);
    });

    it('returns 400 for an invalid id format', async () => {
        const res = await api.delete(`${BASE}/sites/abc`);

        expect(res.status).toBe(400);
    });
});
describe('sites routes without a token', () => {
    it('lets anyone list sites (public, 200)', async () => {
        await SiteModel.create(validSite);
        const res = await request(app).get(`${BASE}/sites`);

        expect(res.status).toBe(200);
        expect(res.body).toHaveLength(1);
    });

    it('lets anyone view one site (public, 200)', async () => {
        const site = await SiteModel.create(validSite);
        const res = await request(app).get(`${BASE}/sites/${site._id}`);

        expect(res.status).toBe(200);
    });

    it('rejects creating a site with no token (401)', async () => {
        const res = await request(app).post(`${BASE}/sites`).send(validSite);

        expect(res.status).toBe(401);
        expect(res.body.error).toBe('UnauthorizedError');
        expect(await SiteModel.countDocuments()).toBe(0);
    });

    it('rejects updating a site with no token (401)', async () => {
        const site = await SiteModel.create(validSite);
        const res = await request(app).put(`${BASE}/sites/${site._id}`).send({ ...validSite, maxDepth: 25 });

        expect(res.status).toBe(401);
    });

    it('rejects deleting a site with no token (401)', async () => {
        const site = await SiteModel.create(validSite);
        const res = await request(app).delete(`${BASE}/sites/${site._id}`);

        expect(res.status).toBe(401);
        expect(await SiteModel.countDocuments()).toBe(1);
    });

    it('rejects listing the dives at a site with no token, because dives are private (401)', async () => {
        const site = await SiteModel.create(validSite);
        const res = await request(app).get(`${BASE}/sites/${site._id}/dives`);

        expect(res.status).toBe(401);
    });

    it('rejects an invalid token on a protected route (401)', async () => {
        const res = await request(app).post(`${BASE}/sites`).set('Authorization', 'Bearer not.a.token').send(validSite);

        expect(res.status).toBe(401);
    });
});
