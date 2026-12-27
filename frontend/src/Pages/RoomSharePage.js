// Room share: a sheet of text and files for the people in the same room (features/roomshare).
import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { PageShell } from "../components/dashboard/DashKit";
import StartScreen from "../features/roomshare/StartScreen";
import SheetScreen from "../features/roomshare/SheetScreen";
import OpenScreen from "../features/roomshare/OpenScreen";
import JoinScreen from "../features/roomshare/JoinScreen";
import RoomScreen from "../features/roomshare/RoomScreen";

export default function RoomSharePage() {
  return (
    <PageShell>
      <Routes>
        <Route index element={<StartScreen />} />
        <Route path="sheet" element={<SheetScreen />} />
        <Route path="open" element={<OpenScreen />} />
        <Route path="join" element={<JoinScreen />} />
        <Route path="room/:roomId" element={<RoomScreen />} />
        <Route path="*" element={<Navigate to="/room-share" replace />} />
      </Routes>
    </PageShell>
  );
}
