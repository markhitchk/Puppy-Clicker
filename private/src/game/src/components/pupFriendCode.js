// Friend Codes are generated server-side. Check only their shape here;
// the protected Exchange service verifies account standing and ownership.
export const normalizePupFriendCode=value=>
 typeof value==='string'?value.trim().toUpperCase():'';
// Issued codes, plus the reserved official vanity codes (developer + System).
const FRIEND_CODE_PATTERN=/^(?:PUP-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}|PUP-HARLEYTG-DEV|PUP-SYSTEM)$/;
export const isValidPupFriendCode=value=>
 FRIEND_CODE_PATTERN.test(normalizePupFriendCode(value));
