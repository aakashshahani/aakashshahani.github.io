"""Between PokerSim and the page: runs the engine and lets out only what the visitor may know.

`BrowserSession` is PokerSim's own in-browser driver. Its events are picked through here, field by field, inside the
worker, so nothing about a bot's cards is ever sent to the page before a showdown: not the cards, not the bots'
reasoning (it states how strong their hand is), and not the winner's cards when everybody else folded.
"""
import json
import secrets

from pokersim.browser import BrowserSession
from pokersim.live import HUMAN

BOTS = "tag,maniac,fish"  # The Rock, The Maniac, The Fish
STACK = 200  # what the recorded hands began with
TURN = ("to_call", "can_fold", "can_check_call", "can_raise", "min_raise", "max_raise")


class Desk:
    def __init__(self, seed=None):
        self._game = BrowserSession({
            "personas": BOTS, "human": "1", "reveal": "0", "stack": STACK, "max_hands": 1000,
            "seed": secrets.randbelow(2**31 - 2000) if seed is None else seed,
        })
        self._in = set()

    def advance(self, move=""):
        """JSON in and out: `move` is the visitor's, if it was their turn."""
        batch = self._game.advance(json.loads(move) if move else None)
        seen = [e for e in map(self._public, batch["events"]) if e]
        return json.dumps({"events": seen, "waiting": batch["waiting"]})

    def _public(self, e):
        kind = e["type"]
        if kind == "hand_start":
            self._in = {p["name"] for p in e["players"]}
            mine = next((p["cards"] for p in e["players"] if p["name"] == HUMAN), [])
            return {"type": kind, "hand": e["hand"], "names": [p["name"] for p in e["players"]], "cards": mine, "blinds": e["blinds"]}
        if kind == "street":
            return {"type": kind, "street": e["street"], "board": e["board"]}
        if kind == "your_turn":
            return {"type": kind, **{k: e[k] for k in TURN}}
        if kind == "action":
            if e["action"]["type"] == "fold":
                self._in.discard(e["name"])
            return {"type": kind, "name": e["name"], "action": e["action"], "pot": e["pot"], "stacks": e["stacks"], "bets": e["bets"]}
        if kind == "showdown":
            return {"type": kind, "board": e["board"], "shown": e["shown"] if len(self._in) > 1 else {}}
        if kind == "result":
            return {"type": kind, "payoffs": e["payoffs"], "winners": e["winners"], "hand": e["winning_hand"], "stacks": e["final_stacks"]}
        return None
