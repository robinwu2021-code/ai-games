"""
Games Module - 独立游戏模块
============================
A self-contained game module that can be migrated independently.
Supports multiple games with a central registry.

Usage:
    from games import registry
    all_games = registry.list_all()
"""

from games.registry import GameRegistry, GameInfo, registry

__all__ = ['GameRegistry', 'GameInfo', 'registry']
