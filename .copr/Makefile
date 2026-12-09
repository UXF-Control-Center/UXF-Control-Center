# Fedora COPR SCM SRPM Makefile (build method: make_srpm)
# Generates a self-contained SRPM from the checked-out repository branch/commit
# (main) with vendored Cargo crates and cached npm packages so mock builds
# run completely offline on Fedora 45 x86_64.

SHELL := /usr/bin/env bash
MAKEFILE_DIR := $(dir $(abspath $(lastword $(MAKEFILE_LIST))))
REPO_ROOT := $(abspath $(MAKEFILE_DIR)/..)
SPEC_FILE ?= $(REPO_ROOT)/uxf-control-center.spec
outdir ?= $(REPO_ROOT)/target/copr-srpm

PKG_NAME := uxf-control-center
PKG_VER := 3.0.1
PKG_REL := 1
TAR_PREFIX := UXF-Control-Center-$(PKG_VER)-$(PKG_REL)
SRC_TARBALL := $(PKG_NAME)-$(PKG_VER)-$(PKG_REL).tar.gz

.PHONY: srpm

srpm:
	set -euo pipefail; \
	if [ "$$(id -u)" -eq 0 ] && command -v dnf >/dev/null 2>&1; then \
		MISSING_PKGS=(); \
		command -v rpmbuild >/dev/null 2>&1 || MISSING_PKGS+=(rpm-build); \
		command -v cargo >/dev/null 2>&1 || MISSING_PKGS+=(cargo rust); \
		command -v npm >/dev/null 2>&1 || MISSING_PKGS+=(nodejs npm); \
		command -v tar >/dev/null 2>&1 || MISSING_PKGS+=(tar); \
		command -v gzip >/dev/null 2>&1 || MISSING_PKGS+=(gzip); \
		if [ "$${#MISSING_PKGS[@]}" -gt 0 ]; then \
			dnf -y install "$${MISSING_PKGS[@]}"; \
		fi; \
	fi; \
	WORK_DIR="$$(mktemp -d)"; \
	trap 'rm -rf "$$WORK_DIR"' EXIT; \
	STAGE_SRC="$$WORK_DIR/$(TAR_PREFIX)"; \
	mkdir -p "$$STAGE_SRC" "$$WORK_DIR/SOURCES" "$(outdir)"; \
	tar -C "$(REPO_ROOT)" \
		--exclude='./.git' \
		--exclude='./target' \
		--exclude='./daemon/target' \
		--exclude='./gui/target' \
		--exclude='./gui-tauri/src-tauri/target' \
		--exclude='./dist' \
		--exclude='./lib/build' \
		--exclude='./gui-tauri/dist' \
		--exclude='./gui-tauri/dist-ssr' \
		--exclude='./gui-tauri/node_modules' \
		-cf - . | tar -C "$$STAGE_SRC" -xf -; \
	find "$$STAGE_SRC/driver" \
		\( -name '*.o' -o -name '*.ko' -o -name '*.mod*' -o -name '*.cmd' \
		   -o -name '.module-common*' -o -name 'modules.order' -o -name 'Module.symvers' \) -delete; \
	mkdir -p "$$STAGE_SRC/.cargo"; \
	cargo vendor --locked \
		--manifest-path "$$STAGE_SRC/daemon/Cargo.toml" \
		--sync "$$STAGE_SRC/gui/Cargo.toml" \
		--sync "$$STAGE_SRC/gui-tauri/src-tauri/Cargo.toml" \
		"$$STAGE_SRC/vendor" > "$$STAGE_SRC/.cargo/config.toml"; \
	sed -i "s|$$STAGE_SRC/vendor|vendor|g" "$$STAGE_SRC/.cargo/config.toml"; \
	pushd "$$STAGE_SRC/gui-tauri" >/dev/null; \
	npm_config_cache="$$STAGE_SRC/gui-tauri/npm-offline-cache" \
		npm ci --no-audit --no-fund --ignore-scripts; \
	rm -rf "$$STAGE_SRC/gui-tauri/node_modules"; \
	popd >/dev/null; \
	tar -C "$$WORK_DIR" -czf "$$WORK_DIR/SOURCES/$(SRC_TARBALL)" "$(TAR_PREFIX)"; \
	rpmbuild -bs \
		--define "_sourcedir $$WORK_DIR/SOURCES" \
		--define "_srcrpmdir $(outdir)" \
		"$(SPEC_FILE)"
