import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { MapleShort, MAPLE_FRAMES } from "./videos/maple/Maple";

export const Root: React.FC = () => (
  <>
    <Composition id="MapleShort" component={MapleShort} durationInFrames={MAPLE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
