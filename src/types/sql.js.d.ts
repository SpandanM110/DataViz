declare module "sql.js" {
  interface InitConfig {
    locateFile?: (file: string) => string;
  }

  interface SqlDatabase {
    run(sql: string, ...params: unknown[]): void;
    exec(sql: string): Array<{ columns: string[]; values: unknown[][] }>;
    prepare(sql: string): SqlStatement;
    close(): void;
  }

  interface SqlStatement {
    run(params?: unknown[] | Record<string, unknown>): void;
    free(): void;
  }

  interface SqlJs {
    Database: new () => SqlDatabase;
  }

  function initSqlJs(config?: InitConfig): Promise<SqlJs>;
  export default initSqlJs;
}
