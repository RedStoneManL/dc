"""模块字典与项目目录骨架模板。

唯一来源：《AIDA 项目数据规范》§1.3 模块任务 ID（共 19 个），
以及《数据中心设计-v5》§2.3.1 项目目录树、§2.7.4 权限点。
本文件是后端 module_code / 目录骨架 / 文件权限点的单一事实来源，禁止在别处硬编码。
"""

from typing import TypedDict

PHASE_CURRENT = "本期"
PHASE_LATER = "暂不"

# 三层数据区后缀（《数据中心设计-v5》§2.3.3）
STAGES: list[str] = ["输入文件", "解析结果", "输出结果"]

# ===== 19 个 module_id（《AIDA 项目数据规范》§1.3）=====
# module_code -> (中文名, phase)
MODULES: dict[str, tuple[str, str]] = {
    "org-assets": ("组织资产", PHASE_CURRENT),
    "twin-project": ("项目孪生", PHASE_LATER),
    "twin-foundation": ("算力底座孪生", PHASE_CURRENT),
    "contract": ("合同", PHASE_CURRENT),
    "proposal": ("交付预案", PHASE_CURRENT),
    "delivery-scheme": ("交付方案", PHASE_LATER),
    "pm-basic": ("项目管理-基本信息", PHASE_CURRENT),
    "pm-plan": ("项目管理-计划", PHASE_CURRENT),
    "pm-task": ("项目管理-任务", PHASE_CURRENT),
    "pm-risk": ("项目管理-风险", PHASE_CURRENT),
    "pm-assumption": ("项目管理-假设", PHASE_CURRENT),
    "pm-issue": ("项目管理-问题", PHASE_CURRENT),
    "pm-change": ("项目管理-变更", PHASE_CURRENT),
    "ops-survey": ("智慧工勘", PHASE_CURRENT),
    "ops-design": ("规划设计", PHASE_CURRENT),
    "ops-install": ("设备安装", PHASE_CURRENT),
    "ops-deploy": ("部署调测", PHASE_CURRENT),
    "retro": ("项目复盘", PHASE_LATER),
    "program-docs": ("项目文档", PHASE_CURRENT),
}

ALL_MODULE_CODES: list[str] = list(MODULES.keys())
CURRENT_MODULE_CODES: list[str] = [c for c, (_, p) in MODULES.items() if p == PHASE_CURRENT]


def module_name(code: str) -> str | None:
    item = MODULES.get(code)
    return item[0] if item else None


def module_phase(code: str) -> str | None:
    item = MODULES.get(code)
    return item[1] if item else None


# ===== 项目目录骨架模板（《数据中心设计-v5》§2.3.1）=====
# domain = 一级域分组目录（无 module_code）；module = 绑定 module_code 的模块目录。
# flat=True 的模块不建三层（pm-basic / program-docs），直接在模块目录下放文件。


class SkeletonModule(TypedDict, total=False):
    name: str
    module_code: str
    phase: str
    flat: bool
    sub_dirs: dict[str, list[str]]  # 阶段名 -> 预建子目录列表


class SkeletonDomain(TypedDict, total=False):
    name: str
    kind: str  # "domain" | "module"
    module_code: str
    phase: str
    flat: bool
    sub_dirs: dict[str, list[str]]
    children: list[SkeletonModule]


# 顶层条目：部分是分组域（含子模块），部分是直接挂在根下的模块。
# sub_dirs: 阶段名 -> 预建子目录列表，骨架创建时自动在对应阶段下建子目录。
PROJECT_SKELETON: list[SkeletonDomain] = [
    {
        "name": "孪生世界",
        "kind": "domain",
        "children": [
            {"name": "项目孪生", "module_code": "twin-project", "phase": PHASE_LATER, "flat": True},
            {
                "name": "算力底座孪生",
                "module_code": "twin-foundation",
                "phase": PHASE_CURRENT,
                "sub_dirs": {
                    "输入文件": ["CAD", "售前工勘", "机房勘测视频"],
                },
            },
        ],
    },
    {
        "name": "早期介入",
        "kind": "domain",
        "children": [
            {
                "name": "合同",
                "module_code": "contract",
                "phase": PHASE_CURRENT,
                "sub_dirs": {
                    "输入文件": ["合同文件", "BOQ"],
                    "解析结果": ["BOQ"],
                    "输出结果": ["建模仿真"],
                },
            },
            {
                "name": "交付预案",
                "module_code": "proposal",
                "phase": PHASE_CURRENT,
                "sub_dirs": {
                    "输入文件": ["HLD", "服务建议书", "维保建议书", "技术建议书", "合同", "测试用例"],
                    "解析结果": [
                        "HLD解析结果", "服务建议书解析结果", "维保建议书解析结果",
                        "技术建议书解析结果", "测试用例解析结果", "验收策略解析结果",
                    ],
                },
            },
        ],
    },
    {"name": "交付方案", "kind": "module", "module_code": "delivery-scheme", "phase": PHASE_LATER},
    {
        "name": "项目管理",
        "kind": "domain",
        "children": [
            {"name": "基本信息", "module_code": "pm-basic", "phase": PHASE_CURRENT, "flat": True},
            {"name": "计划", "module_code": "pm-plan", "phase": PHASE_CURRENT},
            {"name": "任务", "module_code": "pm-task", "phase": PHASE_CURRENT},
            {"name": "风险", "module_code": "pm-risk", "phase": PHASE_CURRENT},
            {"name": "假设", "module_code": "pm-assumption", "phase": PHASE_CURRENT, "flat": True},
            {"name": "问题", "module_code": "pm-issue", "phase": PHASE_CURRENT},
            {"name": "变更", "module_code": "pm-change", "phase": PHASE_CURRENT, "flat": True},
        ],
    },
    {
        "name": "交付作业",
        "kind": "domain",
        "children": [
            {
                "name": "智慧工勘",
                "module_code": "ops-survey",
                "phase": PHASE_CURRENT,
                "sub_dirs": {
                    "输入文件": ["勘测图片文件夹"],
                },
            },
            {
                "name": "规划设计",
                "module_code": "ops-design",
                "phase": PHASE_CURRENT,
                "sub_dirs": {
                    "输出结果": ["建模仿真", "系统设计"],
                },
            },
            {"name": "设备安装", "module_code": "ops-install", "phase": PHASE_CURRENT},
            {"name": "部署调测", "module_code": "ops-deploy", "phase": PHASE_CURRENT},
        ],
    },
    {"name": "项目复盘", "kind": "module", "module_code": "retro", "phase": PHASE_LATER},
    {"name": "Skill定制", "kind": "domain", "children": []},
    {"name": "项目文档", "kind": "module", "module_code": "program-docs", "phase": PHASE_CURRENT, "flat": True},
]
