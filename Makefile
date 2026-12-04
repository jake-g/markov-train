PORT ?= 8000
MSG ?= Add 1906 Markov Train interactive site, simulator, and animated plates

.PHONY: help serve open test check format generate-gifs setup-hooks pre-commit publish clean

help:
	@echo "Markov Train Makefile targets:"
	@echo "  make serve          Start local preview server on http://127.0.0.1:$(PORT)"
	@echo "  make open           Open index.html directly in the default browser"
	@echo "  make test           Run JS test suite (js/test.js)"
	@echo "  make check          Run tests plus Python GIF script validation"
	@echo "  make generate-gifs  Regenerate all four animated patent GIF plates"
	@echo "  make format         Format web files (prettier) and GIF script (yapf)"
	@echo "  make setup-hooks    Install git pre-commit hooks"
	@echo "  make pre-commit     Run pre-commit across all files"
	@echo "  make publish        Run check, commit changes, and push to origin main"
	@echo "  make clean          Remove Python cache and macOS metadata files"

serve:
	python3 -m http.server $(PORT) --bind 127.0.0.1

open:
	open index.html

test:
	node --test js/test.js

check: test
	python3 -m py_compile assets/gifs/generate_gifs.py

generate-gifs:
	python3 assets/gifs/generate_gifs.py

format:
	@if command -v npx >/dev/null 2>&1; then \
		npx --yes prettier --write "README.md" "index.html" "styles.css" "js/*.js"; \
	else \
		echo "Skipping prettier (npx not found)"; \
	fi
	@if command -v yapf >/dev/null 2>&1; then \
		yapf --style="{based_on_style: google, indent_width: 2, column_limit: 80}" -i assets/gifs/generate_gifs.py; \
	fi

setup-hooks:
	pre-commit install

pre-commit:
	pre-commit run --all-files

publish: check
	git status --short
	git add .
	git commit -m "$(MSG)"
	git push -u origin main
	@echo "Published to main. Site: https://jake-g.github.io/markov-train/"

clean:
	rm -rf assets/gifs/__pycache__
	find . -name ".DS_Store" -delete
	find . -name "*.pyc" -delete
