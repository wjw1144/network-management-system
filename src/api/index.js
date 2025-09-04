// src/api/index.js
import axios from "axios";

// 创建指向本地 Flask BFF 的 Axios 实例
const client = axios.create({
  baseURL: "http://localhost:3000/api", // 指向 Flask 服务根路径 :contentReference[oaicite:0]{index=0}
  timeout: 5000,
});

// 获取 Zabbix Token
export function fetchToken() {
  return client.get("/token"); // 对应后端 GET /api/token :contentReference[oaicite:1]{index=1}
}

// 获取所有主机
export function fetchHosts() {
  return client.get("/hosts"); // 对应后端 GET /api/hosts :contentReference[oaicite:2]{index=2}
}

// 获取某主机的监控项
export function fetchItems(hostid) {
  return client.get(`/hosts/${hostid}/items`); // 对应后端 GET /api/hosts/:hostid/items :contentReference[oaicite:3]{index=3}
}
