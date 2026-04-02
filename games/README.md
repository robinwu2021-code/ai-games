# 儿童益智游戏中心

独立的 Next.js 游戏项目，无外部依赖。

## 快速启动

```bash
npm install
npm run dev
# 访问 http://localhost:3000
```

## 游戏列表

| 游戏 | 年龄 | 说明 |
|------|------|------|
| 🦕 恐龙记忆翻牌 | 4-10岁 | 翻转卡片找配对，训练记忆力 |
| 🔢 数字消消乐 | 5-10岁 | 点击两数之和为10的气泡 |
| 🧩 形状拼拼看 | 4-8岁 | 拖拽形状碎片拼入轮廓 |
| ⌨️ 键盘打字练习 | 6-12岁 | 字母练习 + 单词下落两种模式 |

## 新增游戏

1. 在 `games/registry.py` 中注册游戏信息
2. 在 `src/app/games/page.tsx` 的 `GAMES` 数组中添加卡片配置
3. 创建 `src/app/games/<game-id>/page.tsx`

## Python 注册中心（可选后端）

```python
from games import registry
for game in registry.list_all():
    print(game.name_zh, game.url_path)
```
