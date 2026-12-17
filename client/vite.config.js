import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// host: true -> client juga bisa dibuka dari perangkat lain di jaringan yang sama (http://IP-laptop:5173)
export default defineConfig({
  plugins: [react()],
  server: { host: true, port: 5173 },
});
