import { useEffect } from "react";
import { Navigate, useParams } from "react-router-dom";
import GameScreen from "@/components/GameScreen";
import { getLevel } from "@/lib/levels";

const Play = () => {
  const { levelId, mode } = useParams<{ levelId: string; mode: string }>();
  const level = getLevel(levelId);
  const practice = mode === "practice";

  useEffect(() => {
    if (level) document.title = `${level.name} — Cube Runner 2D`;
  }, [level]);

  if (!level) return <Navigate to="/" replace />;

  return <GameScreen key={`${level.id}-${practice ? "practice" : "classic"}`} level={level} practice={practice} />;
};

export default Play;
