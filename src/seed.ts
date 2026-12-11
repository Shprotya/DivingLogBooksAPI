// Run with:  npm run seed

// Safe to run again: each user is created if missing, or has its name and password
// reset if it already exists. Dives logged before ownership was added (no owner)
// are shared out between the seed users. Sites are not touched.
import argon2 from 'argon2';
import { connectDB, disconnectDB } from './config/database';
import { UserModel } from './models/user_model';
import { DiveModel } from './models/dive_model';
import { hashOptions } from './services/auth_service';

export const SEED_USERS = [
    { name: 'Alice Diver', email: 'alice@example.com', password: 'alice dives deep' },
    { name: 'Ben Diver', email: 'ben@example.com', password: 'ben loves wrecks' },
];

async function seed(): Promise<void> {
    await connectDB();
    // Make sure the unique index on email exists before writing
    await UserModel.init();

    for (const user of SEED_USERS) {
        const passwordHash = await argon2.hash(user.password, hashOptions);

        // upsert: update the user with this email, or create it if there isn't one
        await UserModel.findOneAndUpdate(
            { email: user.email },
            { name: user.name, email: user.email, passwordHash },
            { upsert: true, runValidators: true }
        );
        console.log(`Seeded ${user.email}`);
    }

    // Give every dive without an owner to Alice or Ben, taking turns
    const users = await UserModel.find({ email: { $in: SEED_USERS.map((u) => u.email) } }).sort({ email: 1 });
    const ownerless = await DiveModel.find({ owner: { $exists: false } }).sort({ date: 1 });
    for (const [i, dive] of ownerless.entries()) {
        // updateOne changes only the owner field and leaves the rest of the dive as it is
        await DiveModel.updateOne({ _id: dive._id }, { owner: users[i % users.length]._id });
    }
    console.log(`Gave ${ownerless.length} dives without an owner to the seed users`);

    await disconnectDB();
}

seed().catch(async (error) => {
    console.error('Seeding failed:', error);
    await disconnectDB();
    process.exit(1);
});
