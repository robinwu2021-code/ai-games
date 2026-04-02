"""
Game Registry - 游戏注册中心
Manages all available games. Games register themselves here.
"""
from dataclasses import dataclass, field
from typing import Optional


@dataclass
class GameInfo:
    id: str
    name_zh: str
    name_en: str
    description_zh: str
    description_en: str
    min_age: int
    max_age: int
    url_path: str
    tags: list[str] = field(default_factory=list)
    is_available: bool = True


class GameRegistry:
    """Central registry for all games in the module."""

    def __init__(self) -> None:
        self._games: dict[str, GameInfo] = {}
        self._register_builtin_games()

    def _register_builtin_games(self) -> None:
        self.register(GameInfo(
            id="memory-cards",
            name_zh="恐龙记忆翻牌",
            name_en="Dino Memory Cards",
            description_zh="翻转卡片，找到配对的恐龙！训练记忆力和专注力。",
            description_en="Flip cards and find matching dinosaurs! Train memory and focus.",
            min_age=4,
            max_age=10,
            url_path="/games/memory-cards",
            tags=["memory", "puzzle", "dinosaurs", "single-player"],
        ))
        self.register(GameInfo(
            id="number-pop",
            name_zh="数字消消乐",
            name_en="Number Pop",
            description_zh="点击两个相加等于10的气泡消除！训练心算和反应速度。",
            description_en="Pop bubble pairs that sum to 10! Train mental math and reaction speed.",
            min_age=5,
            max_age=10,
            url_path="/games/number-pop",
            tags=["math", "reaction", "puzzle", "single-player"],
        ))
        self.register(GameInfo(
            id="shape-puzzle",
            name_zh="形状拼拼看",
            name_en="Shape Puzzle",
            description_zh="拖动形状碎片拼入轮廓框，训练空间思维和手眼协调。",
            description_en="Drag shape pieces into their outlines! Train spatial thinking.",
            min_age=4,
            max_age=8,
            url_path="/games/shape-puzzle",
            tags=["shapes", "drag-drop", "spatial", "single-player"],
        ))
        self.register(GameInfo(
            id="typing",
            name_zh="键盘打字练习",
            name_en="Typing Practice",
            description_zh="字母练习和单词下落两种模式，训练键盘打字速度和准确率。",
            description_en="Letter practice and falling words modes to build keyboard typing speed and accuracy.",
            min_age=6,
            max_age=12,
            url_path="/games/typing",
            tags=["typing", "keyboard", "english", "reaction"],
        ))
        # Future games can be registered here or via plugins

    def register(self, game: GameInfo) -> None:
        self._games[game.id] = game

    def get(self, game_id: str) -> Optional[GameInfo]:
        return self._games.get(game_id)

    def list_all(self) -> list[GameInfo]:
        return list(self._games.values())

    def list_available(self) -> list[GameInfo]:
        return [g for g in self._games.values() if g.is_available]

    def list_for_age(self, age: int) -> list[GameInfo]:
        return [g for g in self._games.values() if g.min_age <= age <= g.max_age]


# Global singleton registry
registry = GameRegistry()
