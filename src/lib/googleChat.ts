export const GOOGLE_CHAT_API_BASE = 'https://chat.googleapis.com/v1';
export const GOOGLE_CHAT_PROJECT_ID = 'tidy-node-qpthm';
export const GOOGLE_CHAT_CONSOLE_URL = `https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat?project=${GOOGLE_CHAT_PROJECT_ID}`;

export type ChatSpaceKind = 'SPACE' | 'GROUP_CHAT' | 'DIRECT_MESSAGE' | 'SPACE_UNSPECIFIED';

export interface ChatSpace {
  name: string; // e.g. "spaces/AAAABBBB"
  displayName: string;
  spaceType: ChatSpaceKind;
  spaceThreadingState?: string;
  membershipCount?: {
    joinedDirectHumanUserCount?: number;
    joinedGroupCount?: number;
  };
  externalUserAllowed?: boolean;
}

export interface ChatMessage {
  name: string;
  sender?: {
    name?: string;
    displayName?: string;
    type?: 'HUMAN' | 'BOT' | string;
  };
  createTime?: string;
  text?: string;
  formattedText?: string;
  thread?: {
    name?: string;
  };
  annotations?: unknown[];
}

export interface ChatMember {
  name: string;
  member?: {
    name?: string;
    displayName?: string;
    type?: string;
  };
  role?: string;
}

export type GoogleChatErrorKind =
  | 'chat_app_not_configured'
  | 'workspace_required'
  | 'token_expired'
  | 'permission_denied'
  | 'api_error';

export class GoogleChatApiError extends Error {
  public readonly status: number;
  public readonly kind: GoogleChatErrorKind;

  constructor(status: number, kind: GoogleChatErrorKind, message: string) {
    super(message);
    this.name = 'GoogleChatApiError';
    this.status = status;
    this.kind = kind;
  }
}

const SAFE_SPACE_NAME_REGEX = /^spaces\/[a-zA-Z0-9_-]{1,128}$/;

export function validateSpaceResourceName(spaceName: string): string {
  const trimmed = (spaceName || '').trim();
  if (!SAFE_SPACE_NAME_REGEX.test(trimmed)) {
    throw new Error('Invalid Google Chat space resource identifier.');
  }
  return trimmed;
}

export function isConsumerGmailEmail(email?: string | null): boolean {
  if (!email) return false;
  const domain = email.trim().toLowerCase().split('@')[1] || '';
  return domain === 'gmail.com' || domain === 'googlemail.com';
}

export function extractGoogleApiErrorMessage(rawBody: string, fallbackStatus: number): string {
  try {
    const parsed = JSON.parse(rawBody);
    const msg = parsed?.error?.message || parsed?.message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg.trim();
    }
  } catch {
    // non-JSON response
  }
  return rawBody?.trim() || `Google Chat API returned HTTP ${fallbackStatus}.`;
}

export function classifyGoogleChatError(
  status: number,
  rawBody: string
): { kind: GoogleChatErrorKind; message: string } {
  const message = extractGoogleApiErrorMessage(rawBody, status);
  const lower = message.toLowerCase();

  if (status === 404 && lower.includes('google chat app not found')) {
    return {
      kind: 'chat_app_not_configured',
      message:
        'Google Chat app not found. To create a Chat app, you must turn on the Chat API and configure the app in the Google Cloud console.',
    };
  }

  if (status === 401) {
    return {
      kind: 'token_expired',
      message: 'Your Google Chat session expired. Click Sign in with Google to refresh access.',
    };
  }

  if (
    status === 400 ||
    status === 403 ||
    lower.includes('workspace') ||
    lower.includes('gmail') ||
    lower.includes('domain')
  ) {
    if (
      lower.includes('workspace') ||
      lower.includes('consumer') ||
      lower.includes('not supported') ||
      lower.includes('chat is not enabled') ||
      lower.includes('service has not been used')
    ) {
      return {
        kind: 'workspace_required',
        message:
          'Google Chat API requires a Business or Enterprise Google Workspace account with Google Chat enabled (consumer @gmail.com accounts are not supported).',
      };
    }

    if (status === 403) {
      return {
        kind: 'permission_denied',
        message,
      };
    }
  }

  return { kind: 'api_error', message };
}

async function chatFetchJson<T>(
  accessToken: string,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  if (!accessToken || !accessToken.trim()) {
    throw new GoogleChatApiError(401, 'token_expired', 'Missing Google Chat access token.');
  }

  const res = await fetch(`${GOOGLE_CHAT_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  });

  if (!res.ok) {
    const raw = await res.text().catch(() => '');
    const classified = classifyGoogleChatError(res.status, raw);
    throw new GoogleChatApiError(res.status, classified.kind, classified.message);
  }

  return (await res.json()) as T;
}

export async function listChatSpaces(accessToken: string): Promise<ChatSpace[]> {
  const data = await chatFetchJson<{ spaces?: ChatSpace[] }>(accessToken, '/spaces?pageSize=50');
  const spaces = Array.isArray(data.spaces) ? data.spaces : [];
  return spaces.map((s) => ({
    ...s,
    displayName:
      s.displayName?.trim() ||
      (s.spaceType === 'DIRECT_MESSAGE' ? 'Direct Message' : s.name.replace('spaces/', 'Space ')),
    spaceType: s.spaceType || 'SPACE',
  }));
}

export async function listSpaceMessages(
  accessToken: string,
  spaceName: string
): Promise<ChatMessage[]> {
  const safeSpace = validateSpaceResourceName(spaceName);
  const data = await chatFetchJson<{ messages?: ChatMessage[] }>(
    accessToken,
    `/${safeSpace}/messages?pageSize=40&orderBy=createTime%20asc`
  );
  return Array.isArray(data.messages) ? data.messages : [];
}

export async function listSpaceMembers(
  accessToken: string,
  spaceName: string
): Promise<ChatMember[]> {
  const safeSpace = validateSpaceResourceName(spaceName);
  const data = await chatFetchJson<{ memberships?: ChatMember[] }>(
    accessToken,
    `/${safeSpace}/members?pageSize=25`
  );
  return Array.isArray(data.memberships) ? data.memberships : [];
}

export async function sendSpaceMessage(
  accessToken: string,
  spaceName: string,
  text: string
): Promise<ChatMessage> {
  const safeSpace = validateSpaceResourceName(spaceName);
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error('Message text cannot be empty.');
  }
  return chatFetchJson<ChatMessage>(accessToken, `/${safeSpace}/messages`, {
    method: 'POST',
    body: JSON.stringify({ text: trimmed }),
  });
}

export function formatSpaceTypeLabel(spaceType: ChatSpaceKind): string {
  switch (spaceType) {
    case 'DIRECT_MESSAGE':
      return 'Direct Message';
    case 'GROUP_CHAT':
      return 'Group Chat';
    default:
      return 'Space';
  }
}

export function formatChatTimestamp(isoTime?: string): string {
  if (!isoTime) return 'Just now';
  const date = new Date(isoTime);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ============================================================================
// Interactive Preview Mode Data (Used when exploring before Workspace setup)
// ============================================================================
export const PREVIEW_CHAT_SPACES: ChatSpace[] = [
  {
    name: 'spaces/covenant-round-4',
    displayName: 'FL Round #4 Coordination',
    spaceType: 'SPACE',
    membershipCount: { joinedDirectHumanUserCount: 14 },
  },
  {
    name: 'spaces/staking-governance',
    displayName: 'UTC Staking & Governance',
    spaceType: 'SPACE',
    membershipCount: { joinedDirectHumanUserCount: 9 },
  },
  {
    name: 'spaces/live-curators',
    displayName: 'Music Stream Curators',
    spaceType: 'GROUP_CHAT',
    membershipCount: { joinedDirectHumanUserCount: 6 },
  },
  {
    name: 'spaces/dm-izzie',
    displayName: 'Izzuddin Slaton (Co-Architect)',
    spaceType: 'DIRECT_MESSAGE',
    membershipCount: { joinedDirectHumanUserCount: 2 },
  },
];

export const PREVIEW_CHAT_MESSAGES: Record<string, ChatMessage[]> = {
  'spaces/covenant-round-4': [
    {
      name: 'spaces/covenant-round-4/messages/1',
      sender: { displayName: 'Maya Chen · Validator Node', type: 'HUMAN' },
      createTime: new Date(Date.now() - 48 * 60_000).toISOString(),
      text: 'Round #4 Byzantine median aggregation stayed within ±18.4% across all 12 edge nodes. Ready to finalize once the last gradient audit clears.',
    },
    {
      name: 'spaces/covenant-round-4/messages/2',
      sender: { displayName: 'Elena Vance · Cryptography Lead', type: 'HUMAN' },
      createTime: new Date(Date.now() - 21 * 60_000).toISOString(),
      text: 'Confirmed Merkle proofs for IPFS hash QmR4Covenant99x. Staking tier multipliers (up to 1.85x Archon) are synced cleanly.',
    },
  ],
  'spaces/staking-governance': [
    {
      name: 'spaces/staking-governance/messages/1',
      sender: { displayName: 'Marcus Wright · Archon Staker', type: 'HUMAN' },
      createTime: new Date(Date.now() - 120 * 60_000).toISOString(),
      text: 'Proposal #14: Allocate 12% of Round #5 treasury yield to long-duration (180d/365d) FL contributors. Governance weight snapshot looks healthy.',
    },
  ],
  'spaces/live-curators': [
    {
      name: 'spaces/live-curators/messages/1',
      sender: { displayName: 'Liam Park · Channel Host', type: 'HUMAN' },
      createTime: new Date(Date.now() - 75 * 60_000).toISOString(),
      text: 'Focus Flow Lofi channel hit 5 concurrent listeners — 2.0x crowd multiplier active on live UTC tick payouts.',
    },
  ],
  'spaces/dm-izzie': [
    {
      name: 'spaces/dm-izzie/messages/1',
      sender: { displayName: 'Izzuddin Stonewall Slaton', type: 'HUMAN' },
      createTime: new Date(Date.now() - 15 * 60_000).toISOString(),
      text: 'Welcome to the Covenant Google Chat bridge. Post live Federated Learning updates or governance alerts directly into your team spaces once Workspace Chat is configured.',
    },
  ],
};
