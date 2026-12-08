import { SystemUser, UserProfileRole, UserSession } from '../types';

const PASSWORD_PEPPER = 'estagia_crsc_ecom_v1:';

/**
 * Pure TypeScript SHA-256 implementation (UTF-8 aware) so password hashing works
 * identically in any browser context and Node/tsx verification without async timing issues.
 */
export function sha256Hex(input: string): string {
  const utf8 = unescape(encodeURIComponent(input));
  const msgLen = utf8.length;
  const words: number[] = [];

  for (let i = 0; i < msgLen; i++) {
    words[i >> 2] |= (utf8.charCodeAt(i) & 0xff) << ((3 - (i % 4)) * 8);
  }
  words[msgLen >> 2] |= 0x80 << ((3 - (msgLen % 4)) * 8);
  const bitLen = msgLen * 8;
  const totalWords = (((msgLen + 8) >> 6) + 1) * 16;
  while (words.length < totalWords) words.push(0);
  words[totalWords - 2] = Math.floor(bitLen / 0x100000000);
  words[totalWords - 1] = bitLen >>> 0;

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];

  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  const W = new Array<number>(64);
  for (let i = 0; i < totalWords; i += 16) {
    for (let t = 0; t < 16; t++) W[t] = words[i + t] | 0;
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(7, W[t - 15]) ^ rotr(18, W[t - 15]) ^ (W[t - 15] >>> 3);
      const s1 = rotr(17, W[t - 2]) ^ rotr(19, W[t - 2]) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + W[t]) | 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }

    H[0] = (H[0] + a) | 0;
    H[1] = (H[1] + b) | 0;
    H[2] = (H[2] + c) | 0;
    H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0;
    H[5] = (H[5] + f) | 0;
    H[6] = (H[6] + g) | 0;
    H[7] = (H[7] + h) | 0;
  }

  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

export function hashUserPassword(rawPassword: string): string {
  return sha256Hex(`${PASSWORD_PEPPER}${rawPassword}`);
}

export function verifyUserPassword(rawPassword: string, user: SystemUser): boolean {
  if (!rawPassword) return false;
  if (user.senhaHash && user.senhaHash === hashUserPassword(rawPassword)) {
    return true;
  }
  if (user.senha && user.senha === rawPassword) {
    return true;
  }
  return false;
}

export function getTodayBrDateFormatted(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function getCurrentActionDateTimeBr(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} às ${hh}:${min}`;
}

export function formatUserAttribution(
  user?: Pick<UserSession, 'usuario' | 'nomeCompleto'> | null
): string {
  if (!user) return 'Sistema';
  const nome = user.nomeCompleto?.trim();
  const login = user.usuario?.trim();
  if (nome && login) return `${nome} (${login})`;
  return nome || login || 'Sistema';
}

export function getUserCreditName(
  user?: Pick<UserSession, 'nomeCompleto' | 'nomeCreditos'> | null
): string {
  if (!user) return '';
  const creditName = user.nomeCreditos?.trim();
  if (creditName) return creditName;
  return user.nomeCompleto?.trim() || '';
}

export function extractFirstNameLabel(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withoutParens = trimmed.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const firstToken = (withoutParens || trimmed).split(/\s+/)[0] || '';
  return firstToken;
}

export function isMasterUser(perfil?: UserProfileRole | string | null): boolean {
  return perfil === 'master';
}

export function isAdminOrMaster(perfil?: UserProfileRole | string | null): boolean {
  return perfil === 'master' || perfil === 'admin';
}

export function getUserRoleLabel(perfil?: UserProfileRole | string | null): string {
  if (perfil === 'master') return 'Administrador Master';
  if (perfil === 'admin') return 'Administrador';
  return 'Membro da Equipe';
}

export function getUserRoleShortLabel(perfil?: UserProfileRole | string | null): string {
  if (perfil === 'master') return 'Master';
  if (perfil === 'admin') return 'Admin';
  return 'Membro';
}

export function createBootstrapAdminUser(): SystemUser {
  return {
    id: 'usr_admin_augusto',
    usuario: 'augusto',
    senhaHash: hashUserPassword(String.fromCharCode(49, 50, 51, 52)),
    nomeCompleto: 'Augusto Curto Biason de Oliveira',
    cargo: 'Policial Penal III',
    setor: 'Equipe de Comunicação CRSC',
    perfil: 'master',
    status: 'ativo',
    createdAt: new Date().toISOString(),
  };
}

export function buildSessionFromUser(user: SystemUser, dataLogin?: string): UserSession {
  const cleanCredit = user.nomeCreditos?.trim();
  return {
    id: user.id,
    usuario: user.usuario,
    nomeCompleto: user.nomeCompleto,
    ...(cleanCredit ? { nomeCreditos: cleanCredit } : {}),
    cargo: user.cargo,
    setor: user.setor,
    perfil: user.perfil,
    dataLogin: dataLogin || getTodayBrDateFormatted(),
  };
}
