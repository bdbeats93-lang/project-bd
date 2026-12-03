# BD STUDIO R14 · First preview

- The opening wordmark animates for 1.85 seconds. **Skip intro** and Escape open the workspace immediately. Reduced-motion mode shows a short static version. There is no autoplay audio.
- On startup and after **FILE → New project**, the Channel Rack contains **Kik, Clap, Snare, Hit** in that order. All 16 steps in each channel are blank. Pattern and audio clips, Piano Roll, automation, and project-specific imported files are reset. The Browser collection and local sample folders are separate and unchanged. Saved projects open with their own channels and content.
- **FILE → Project Vault…** keeps up to five explicitly saved snapshots, including clips, samples and settings. Save another snapshot as your project changes; it doesn't replace an older one or the existing autosave. Choose **Restore** to open a snapshot or **Download** for a portable project backup. The Vault lives in the same browser profile and preview address; clearing site data can remove it.
- Validate with the scripts in `scripts/` (intro, new project, Project Vault and existing drag/import/zoom) using Playwright with the app running locally. No production deployment is needed.
