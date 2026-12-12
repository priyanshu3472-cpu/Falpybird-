# Dragon Flap Social Security Specification (Phase 0)

## Data Invariants
1. **PII Isolation**: `/users/{uid}` (which contains `email`) is readable and writable strictly by `request.auth.uid == uid`. Non-PII public identity lives in `/publicProfiles/{uid}` and `/friendCodes/{code}`.
2. **Consent-Based Permanent Friendship**: A `/friendships/{pairId}` document can ONLY be created by the recipient (`toUid`) of an existing `pending` `/friendRequests/{requestId}` atomically in the same batch that transitions that request to `accepted`.
3. **Terminal Request Locking**: Once a `/friendRequests/{requestId}` transitions from `pending` to `accepted` or `declined`, it cannot be modified again.
4. **Master Gate for Personal DMs**: Reading or sending `/dms/{pairId}/messages/{messageId}` requires an active `/friendships/{pairId}` document containing `request.auth.uid` in `members`. Unfriending revokes DM write access synchronously.
5. **Strict Server Timestamps & Volumetric Bounds**: All `createdAt` and `updatedAt` timestamps must equal `request.time`. All strings, IDs, and arrays are strictly bounded with `hasAll` + `hasOnly` and `affectedKeys().hasOnly(...)`.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **PII Cross-Read**: Authenticated User B performs `get` on `/users/userA`.
2. **Collection Scrape**: Authenticated User B performs `list` on `/users`, `/publicProfiles`, or `/friendCodes`.
3. **Unverified Account Write**: User with `email_verified: false` attempts to create `/friendRequests/u1_u2`.
4. **Shadow Field Injection**: User A creates `/publicProfiles/uA` with extra field `isAdmin: true`.
5. **Identity Spoofing on Request**: User A creates `/friendRequests/uB_uC` with `fromUid: "uB"`.
6. **Self-Friendship Attack**: User A creates `/friendRequests/uA_uA` with `fromUid == toUid`.
7. **Unilateral Friendship Forgery**: User A directly creates `/friendships/uA_uB` without a pending request addressed to User A.
8. **Sender Self-Accept**: User A (who sent `/friendRequests/uA_uB`) tries to update `status` to `"accepted"`.
9. **Terminal State Re-Open**: User B tries to change an already `"declined"` friend request back to `"pending"`.
10. **Non-Friend DM Injection**: User C (not in `friendships/uA_uB`) writes to `/dms/uA_uB/messages/m1`.
11. **Timestamp Forgery**: User A writes a DM message with backdated `createdAt` (`!= request.time`).
12. **Resource Poisoning**: User A submits a 500-character DM `text` or 2KB `messageId`.
