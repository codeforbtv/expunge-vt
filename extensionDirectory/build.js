const vuePlugin = require("esbuild-plugin-vue3")
const esbuild = require('esbuild');
const exec = require('child_process').exec;
const { copyFileSync, cpSync, mkdirSync, readdirSync, rmSync } = require('fs');

// Start clean, so a file that was renamed or deleted doesn't ship. The packages stay, because they're slow to get.
mkdirSync('build', { recursive: true });
for (const file of readdirSync('build')) {
    if (file !== 'node_modules') rmSync(`build/${file}`, { recursive: true });
}

esbuild.build({
    entryPoints: ['background.js', 'store.mjs', 'index.js', 'manage-counts.js', 'payload.js', 'filings.js', 'saveFile.js', 'guide.js'],
    bundle: true,
    outdir: 'build/',
    external: ['/fonts/*'], // served from static/fonts/
    plugins: [vuePlugin(),
    {
        name: "postbuild",
        setup(build) {
            build.onEnd(async (result) => {
                const staticDir = './static';
                const packageJson = './package.json';
                const buildDir = './build/';
                const productionBuild = "npm install --omit=dev";
                cpSync(staticDir, buildDir, {
                    force: true,
                    recursive: true
                });
                const { writePracticePages } = await import('./practice/pages.mjs');
                writePracticePages(buildDir);
                cpSync('../guide', buildDir + 'guide', { recursive: true }); // shown when GitHub can't be reached
                copyFileSync(packageJson, buildDir + packageJson);
                copyFileSync('./package-lock.json', buildDir + 'package-lock.json'); // so the versions we tested are the ones that ship
                exec(productionBuild,
                    {
                        cwd: buildDir
                    })
            })
        }
    }],
    loader: {
        '.eot': 'dataurl',
        '.png': 'file',
        '.ttf': 'dataurl',
        '.svg': 'dataurl',
        '.woff': 'dataurl',
        '.woff2': 'dataurl',
    },
    define: {
        "process.env.NODE_ENV": JSON.stringify("development"),
        "__VUE_PROD_HYDRATION_MISMATCH_DETAILS__": "false", // Vue warns if this isn't set
    },
});
