/**
 * 应用入口。
 *
 * 注意加载顺序：现有 UI 代码沿用「全局 window 桥接」——
 * 提供方（icons / file-type-icons / components / data）必须先于
 * 消费方（pages / app）执行，后者在模块顶部从 window 读取共享符号。
 * 因此此处的 import 顺序具有语义，请勿随意调整。
 */
import './styles/visual-system.css';
import './styles/app.css';

// 1) 提供方：图标、UI 套件、数据层（向 window 注入共享符号）
import './icons/icons.jsx';
import './icons/file-type-icons.jsx';
import './core/china-regions.jsx';
import './core/components.jsx';
import './core/data.jsx';

// 2) 消费方：各业务页面（依赖上面的共享符号，并把页面组件注入 window）
import './pages/pages-assets.jsx';
import './pages/pages-org-assets.jsx';
import './pages/pages-skill.jsx';
import './pages/pages-skill-fusion.jsx';
import './pages/pages-ontology.jsx';
import './pages/pages-config.jsx';
import './pages/pages-misc.jsx';

// 3) 应用外壳：读取页面组件并挂载（内部调用 createRoot 渲染）
import './app.jsx';
