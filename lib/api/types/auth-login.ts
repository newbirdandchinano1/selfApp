/**
 * POST /api/app/auth/login 成功 data。
 * 与 self_app_back/src/schemas/auth-login.ts（S7）手写对齐；改后端 schema 须同批改此文件。
 */
export type AuthLoginData = {
  token: string;
  admin: {
    id: string;
    username: string;
    phone?: string | null;
  };
};

export type AuthLoginBody = {
  username: string;
  password: string;
};
