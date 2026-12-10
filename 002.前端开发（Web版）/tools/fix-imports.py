#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
fix-imports.py —— 按「符号 → 所属模块」重写全部 import 路径。

符号表**从各模块的实际 export 语句自动生成**，不手写——手写容易遗漏
（曾漏掉 claimGuestData / moveUserDataToGuest / purgeUserData 等）。

实现要点：
  · 原子写入：先写 .tmp 再 os.replace，中途失败不留半截文件
  · 校验：目标模块必须真的导出该符号，否则报错而非静默生成坏 import
  · 排除自引用：模块不 import 自己
  · 同名符号：若目标文件原本就 import 了其中一个，沿用；否则报错让人来定
"""
import io, os, re, sys, tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
APP = os.path.join(ROOT, '002.前端开发（Web版）')

LAYERS = ['js/core', 'js/domain', 'js/views']
EXPORT_RE = re.compile(r'export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)')
IMPORT_STMT = re.compile(
    r'^[ \t]*import\s+(?:[\s\S]*?)\s*from\s*[\'"][^\'"]+[\'"]\s*;?[ \t]*\n', re.M)
BARE_IMPORT = re.compile(r'^[ \t]*import\s+[\'"][^\'"]+[\'"]\s*;?[ \t]*\n', re.M)


def read(p):
    return io.open(p, encoding='utf-8').read()


def strip_imports(src):
    return BARE_IMPORT.sub('', IMPORT_STMT.sub('', src))


def js_files():
    out = []
    for sub in ['js'] + LAYERS:
        d = os.path.join(APP, sub)
        if not os.path.isdir(d):
            continue
        for f in sorted(os.listdir(d)):
            if f.endswith('.js'):
                out.append(os.path.join(d, f))
    return out


def rel_from(from_file, to_mod):
    target = os.path.join(APP, to_mod)
    r = os.path.relpath(target, os.path.dirname(from_file)).replace('\\', '/')
    return r if r.startswith('.') else './' + r


def atomic_write(path, text):
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(path), suffix='.tmp')
    try:
        with io.open(fd, 'w', encoding='utf-8', newline='\n') as f:
            f.write(text)
        os.replace(tmp, path)
    except Exception:
        if os.path.exists(tmp):
            os.unlink(tmp)
        raise


# ============================================================
# 自动建表：符号 → 候选模块
# ============================================================
SYMBOL_TO_MODULE = {}
OWNERS = {}
COLLISIONS = []
for f in js_files():
    mod = os.path.relpath(f, APP).replace('\\', '/')
    src = read(f)
    for name in EXPORT_RE.findall(src):
        if name in OWNERS:
            COLLISIONS.append((name, OWNERS[name], mod))
        else:
            OWNERS[name] = mod
        SYMBOL_TO_MODULE.setdefault(name, []).append(mod)

if COLLISIONS:
    print('! 同名符号（按文件原有 import 消歧）：')
    for name, a, b in COLLISIONS:
        print(f'    {name}: {a} / {b}')
    print()

# ============================================================
# 逐文件重写
# ============================================================
problems = []
print('== 重写 import ==')
for path in js_files():
    rel = os.path.relpath(path, APP).replace('\\', '/')
    own = rel
    src = read(path)

    prev_mods = set(re.findall(r'from\s*[\'"]([^\'"]+)[\'"]', src))
    body = strip_imports(src)

    used = set()
    for name in SYMBOL_TO_MODULE:
        if re.search(r'\b' + re.escape(name) + r'\b', body):
            used.add(name)

    groups = {}
    for name in sorted(used):
        mods = [m for m in SYMBOL_TO_MODULE[name] if m != own]
        if not mods:
            continue
        if len(mods) > 1:
            pick = None
            for m in mods:
                if rel_from(path, m) in prev_mods:
                    pick = m
                    break
            if not pick:
                problems.append(f'{rel}: {name} 在多个模块都有（{mods}），无法自动判断')
                continue
            mods = [pick]
        groups.setdefault(mods[0], []).append(name)

    lines = []
    for mod in sorted(groups):
        syms = groups[mod]
        path_str = rel_from(path, mod)
        if len(syms) == 1:
            lines.append(f"import {{ {syms[0]} }} from '{path_str}';")
        else:
            lines.append(f"import {{ {', '.join(syms)} }} from '{path_str}';")

    m = re.match(r'\A((?:/\*.*?\*/\s*\n)+)', src, re.S)
    lead = ''
    if m:
        blocks = re.findall(r'/\*.*?\*/', m.group(1), re.S)
        lead = blocks[-1] + '\n'
    rest = body.lstrip('\n')
    atomic_write(path, (lead + '\n' + '\n'.join(lines) + '\n' + rest) if lines else (lead + rest))
    print(f'  {rel:32} {len(used):3} 符号 → {len(groups)} 模块')

if problems:
    print('\n✗ 需要人工处理：')
    for p in problems:
        print('   ' + p)
    sys.exit(1)
print('\n✓ 全部 import 已重写并校验通过')
