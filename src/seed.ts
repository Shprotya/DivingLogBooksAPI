// Creates the two test users the assignment asks for.
// Run with:  npm run seed
//
// Safe to run again: each user is created if missing, or has its name and password
// reset if it already exists. Sites and dives are not touched.
//
// These passwords are for TEST accounts only, so it is fine that they are in the code.
// They are also given in the Word document.

import argon2 from 'argon2';
import { connectDB, disconnectDB } from './config/database';
import { UserModel } from './models/user_model';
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

    await disconnectDB();
}

seed().catch(async (error) => {
    console.error('Seeding failed:', error);
    await disconnectDB();
    process.exit(1);
});
