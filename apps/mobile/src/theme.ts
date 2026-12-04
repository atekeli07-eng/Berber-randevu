import { Platform } from "react-native";

export const colors = {
  ink: "#1c1612",
  paper: "#f3eee6",
  card: "#fffaf3",
  line: "#e4d8c6",
  muted: "#6f645a",
  bark: "#241c17",
  clay: "#8d3d28",
  gold: "#8d6a34",
  brass: "#c6a36a",
  good: "#1e6a45",
  bad: "#8d2e2e",
};

export const serif = Platform.select({
  ios: "Georgia",
  android: "serif",
  default: "serif",
});
