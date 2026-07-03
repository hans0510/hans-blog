import { hashAdminPassword } from "../src/lib/auth/password";

const password = process.argv[2];

if (!password) {
  console.error("Usage: npm run admin:hash-password -- <password>");
  process.exit(1);
}

const hash = await hashAdminPassword(password);
console.log(hash);
