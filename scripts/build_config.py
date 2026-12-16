#!/usr/bin/env python3
"""Генерирует assets/js/config.js из src/config.json."""
import json
import os


def main() -> None:
    src = os.path.join("src", "config.json")
    dst = os.path.join("assets", "js", "config.js")

    with open(src, "r", encoding="utf-8") as f:
        data = json.load(f)

    os.makedirs(os.path.dirname(dst), exist_ok=True)

    with open(dst, "w", encoding="utf-8") as f:
        f.write("// Сгенерировано автоматически из src/config.json\n")
        f.write("export const config = ")
        f.write(json.dumps(data, ensure_ascii=False, indent=4))
        f.write(";\n")

    print(f"OK: {dst}")


if __name__ == "__main__":
    main()