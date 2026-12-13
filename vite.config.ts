import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' để có thể đưa thư mục dist lên GitHub Pages hoặc bất kỳ hosting tĩnh nào
export default defineConfig({ plugins: [react()], base: './' });
