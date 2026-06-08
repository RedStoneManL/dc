/**
 * 兼容性类型声明。
 *
 * 现有 UI 代码通过 window 共享跨文件符号（DCServer、各页面组件等），
 * 这里放宽 window 的索引签名，便于后续逐步以 TypeScript 重写时不报错。
 */
export {};

declare global {
  interface Window {
    [key: string]: any;
    React: typeof import('react');
    DC: any;
    DCServer: any;
    ProjectFS: any;
    OrgAssetFS: any;
  }
}
