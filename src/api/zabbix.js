//src/api/zabbix.js
import axios from "axios";

// 如果前后端同源，可使用相对路径；否则写成完整 URL
const API_BASE = "http://localhost:3000/api";

export async function getZabbixToken() {
  // 直接 GET /api/token，后端返回 { token: "..." }
  const res = await axios.get(`${API_BASE}/token`);
  return res.data.token;
}
