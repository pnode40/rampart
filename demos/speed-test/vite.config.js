import { viteSingleFile } from 'vite-plugin-singlefile';
export default { base: './', plugins: [viteSingleFile()], build: { chunkSizeWarningLimit: 9000 } };
