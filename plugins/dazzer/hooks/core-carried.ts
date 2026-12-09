// Written by scripts/generate.mjs from source/core/digest.json: the core this plugin carries, each way with its
// version, its manifest digest and every file's SHA-256. Never edited by hand.
export const CORE_CARRIED = {
  "version": 2,
  "ways": [
    {
      "key": "connect-a-tool",
      "version": 1,
      "manifest_digest": "2e0ab8bc3b61982260be79d610742295355232233128c9eca8ac485ce91447ad",
      "files": [
        {
          "path": "SKILL.md",
          "sha256": "56b64e246c7a6be10b9265c1ef5c8b5d0fc84b0f8dcd5cb2d67fdc2e9452651d"
        },
        {
          "path": "evals/evals.json",
          "sha256": "2e7a5bf53957068e4b007f22302e4959ee2e4d9abf6c26e0471a168b77a65466"
        },
        {
          "path": "references/proof.md",
          "sha256": "61eb2db68066eb9fcdc243c917a88105d83545d4648735a718836cddde64b330"
        }
      ]
    },
    {
      "key": "make-a-skill",
      "version": 1,
      "manifest_digest": "297179f34e14477a725c0343ab998df372be694d6546ded0140c1b22327eedff",
      "files": [
        {
          "path": "SKILL.md",
          "sha256": "5d4c7324929ad1471ac86c0244ae734d3b8de3f73908d7f4fdb5a6efc8ea7a00"
        },
        {
          "path": "evals/evals.json",
          "sha256": "60aae6c53c6b9f8349806c253a2a6844c2be6d0d254cdb9c764ee4e26bfab770"
        },
        {
          "path": "references/checklist.md",
          "sha256": "ad7bbfa2ead28e925350041b8006ad4b37b415a68593680fc57ee9f9d573d97c"
        },
        {
          "path": "references/correcting-in-dazzer.md",
          "sha256": "ad3f2d505535d74ee747b802f059868bc58c7b597d6540bf362a4cfc20783d89"
        },
        {
          "path": "references/kept-in-dazzer.md",
          "sha256": "224858fe60e3c1bee6262ababdb0cf61b61470a2b09e183da57e50455586f4fc"
        }
      ]
    },
    {
      "key": "work-through",
      "version": 1,
      "manifest_digest": "d5bb446d828950983003ec390f46f60b9aafd7f0611717e39151ab59b92f1f23",
      "files": [
        {
          "path": "SKILL.md",
          "sha256": "f0d4fcb1f2876eaa6f51f87b0f8f2ddc6111f32ad64913dba0bfb7611e06a6fe"
        },
        {
          "path": "evals/evals.json",
          "sha256": "a06a69538d593d3dcb41eb1eb6f8287ee69e6af669ea9a10f6aa8eaa7deea9fe"
        }
      ]
    },
    {
      "key": "voice",
      "version": 2,
      "manifest_digest": "b6dfc3f62c7b3d8f249ae03967944856097bfa7249c9a94eca5cecd53312f4f5",
      "files": [
        {
          "path": "SKILL.md",
          "sha256": "2eb5fa044e8484b5498fa40dfeacceaf57c69b18c06e08cf9c1e966e03dc6daa"
        },
        {
          "path": "evals/evals.json",
          "sha256": "424df0991ba408e5d7d1f685409017ae270a4f3696d37c31b6a114a505df167b"
        },
        {
          "path": "scripts/fill_format.py",
          "sha256": "91cdff4b2ab7354020e6c16c7872bcadf785767ef08ca5b34259ba585174d473"
        }
      ]
    },
    {
      "key": "research",
      "version": 1,
      "manifest_digest": "dd028f4b23d3c4cc97a4138bd2103c062527e07304efad68719c9ad3ce50c603",
      "files": [
        {
          "path": "SKILL.md",
          "sha256": "921d68f8a895af58e5a6e68b54e74647cfce331b41882c43f6d059695d527773"
        },
        {
          "path": "evals/evals.json",
          "sha256": "a6f2c53c27fd075a361ec5837ab5b391cc5cbd993838a776226aeef6739bbcb6"
        },
        {
          "path": "references/reader-brief.md",
          "sha256": "98aa4e76c02eac969a9f03a432d97b4d01cc1e405f1c77c91ab13c4cea8bd889"
        },
        {
          "path": "references/second-reader-brief.md",
          "sha256": "6fd72571bf6da2f40891c2807bade6a78a9c88c061b810d07481327f4942a700"
        },
        {
          "path": "scripts/quote_check.py",
          "sha256": "d8f6e91c01c7ecbd73f32b7d36be5d205c6fb91f6e36150b526cf0bff859540d"
        }
      ]
    }
  ],
  "digest": "13b3a420a44f90c92526bc41fe6c3cc3a697afd14a6d3cea719f9ba62da5eae1"
} as const
