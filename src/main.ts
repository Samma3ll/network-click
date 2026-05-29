import Phaser from "phaser";
import { NetworkScene } from "./scenes/NetworkScene";
import { NetworkGame } from "./simulation/networkGame";
import { NetworkHud } from "./ui/networkHud";
import "./styles.css";

const gameState = new NetworkGame();
const hud = new NetworkHud(document.querySelector<HTMLDivElement>("#hud")!, gameState);

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "game-root",
  backgroundColor: "#071113",
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  scene: [new NetworkScene(gameState, hud)],
};

new Phaser.Game(config);

hud.render();
