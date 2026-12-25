import type {ChatGPTUser} from './chatgpt-auth';

export function isAdminOnlyEmail(email:unknown):boolean {
  return typeof email==='string' && email.trim().toLowerCase()==='magicalhouseee@gmail.com';
}

const ADMIN_EMAILS = new Set([
  'magicalhousee.1@gmail.com',
  'magicalhouseee@gmail.com',
]);

export function isAdminUser(user: ChatGPTUser | null): boolean {
  return !!user && user.provider === 'google' && user.emailVerified === true &&
    ADMIN_EMAILS.has(user.email.trim().toLowerCase());
}
