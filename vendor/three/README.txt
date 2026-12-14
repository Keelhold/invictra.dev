three.min.js is three.js r187 (npm package three@0.187.0, MIT licence, see LICENSE),
bundled and minified with esbuild 0.25 down to the parts /js/eagle3d.js uses:

  entry.js:  export { WebGLRenderer, Scene, OrthographicCamera, Mesh, PlaneGeometry,
                      ShaderMaterial, Texture, CanvasTexture, Vector3 } from 'three';
  npx esbuild entry.js --bundle --format=esm --minify --legal-comments=inline --outfile=three.min.js

Served from this site only; the page makes no requests to any CDN.
