import type { AccountProfile, ApiClient } from '../net/ApiClient';
import type { SaveStore } from '../save/SaveStore';

/**
 * Аккаунт поверх API. Роль берётся не из сети, а из локального права
 * доступа: когда появится сервер, роль придёт в getAccount() и эта
 * логика заменится одной строкой.
 */
export class AccountService {
  profile: AccountProfile | null = null;

  constructor(
    private readonly api: ApiClient,
    private readonly save: SaveStore,
  ) {}

  async init(): Promise<AccountProfile> {
    const p = await this.api.getAccount();
    this.profile = this.withRole(p);
    return this.profile;
  }

  async rename(nickname: string): Promise<AccountProfile> {
    const p = await this.api.renameAccount(nickname);
    this.profile = this.withRole(p);
    return this.profile;
  }

  get roleLabel(): string {
    return this.save.data.admin.role === 'dev' ? 'РАЗРАБОТЧИК' : 'ИГРОК';
  }

  get isDev(): boolean {
    return this.save.data.admin.role === 'dev';
  }

  private withRole(p: AccountProfile): AccountProfile {
    return { ...p, role: this.save.data.admin.role === 'dev' ? 'dev' : 'player' };
  }
}
