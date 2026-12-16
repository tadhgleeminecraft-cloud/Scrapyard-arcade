import { useEffect } from "react";
import { Navigate, useParams } from "react-router-dom";
import GameScreen from "@/components/GameScreen";
import { getClass, isClassId } from "@/lib/classes";

const Play = () => {
  const { classId } = useParams<{ classId: string }>();

  useEffect(() => {
    if (!isClassId(classId)) return;
    document.title = `${getClass(classId).name} — RUSTLINE`;
    return () => {
      document.title = "RUSTLINE — Cel-Shaded Arena Looter-Shooter";
    };
  }, [classId]);

  if (!isClassId(classId)) return <Navigate to="/" replace />;

  return <GameScreen key={classId} classId={classId} />;
};

export default Play;
