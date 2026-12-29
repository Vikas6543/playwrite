#!/usr/bin/env bash
# Reproducible git demo for guide 08. Runs ONLY inside ./demo (this validation folder).
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$HERE"
rm -rf demo
mkdir demo && cd demo
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME="Asha QA" GIT_AUTHOR_EMAIL="asha@example.com"
export GIT_COMMITTER_NAME="Asha QA" GIT_COMMITTER_EMAIL="asha@example.com"
n=0
tick() { n=$((n+1)); export GIT_AUTHOR_DATE="2026-01-10T10:$(printf %02d $n):00+05:30" GIT_COMMITTER_DATE="2026-01-10T10:$(printf %02d $n):00+05:30"; }
run() { echo; echo "\$ $*"; "$@" 2>&1; }

git init -q --bare -b main origin.git
run git init -b main shop-tests
cd shop-tests
git config core.autocrlf false
git config advice.detachedHead false
echo "# Shop tests" > README.md
run git status
run git add README.md
run git status --short
tick; run git commit -m "chore: initial commit"
mkdir -p tests
printf "import { test } from '@playwright/test';\n" > tests/login.spec.ts
printf "node_modules/\ntest-results/\nplaywright-report/\nblob-report/\n.env\n" > .gitignore
mkdir -p node_modules test-results && touch node_modules/x test-results/y && echo "TOKEN=abc" > .env
run git status --short
run git add .
tick; run git commit -m "test: add login spec skeleton"
echo "timeout: 30000" > config.txt
git add config.txt; tick; git commit -qm "chore: add config"
echo "timeout: 60000" > config.txt
run git diff
git add config.txt
run git diff --staged
tick; run git commit -m "test: raise timeout to 60s"
run git log --oneline
run git log --oneline --graph --all
run git remote add origin ../origin.git
run git push -u origin main
run git branch -vv

echo; echo "===== FAST-FORWARD MERGE ====="
run git switch -c feature/search
echo "test('search')" > tests/search.spec.ts; git add .; tick; run git commit -m "test: add search tests"
run git switch main
run git merge feature/search

echo; echo "===== 3-WAY MERGE ====="
run git switch -c feature/cart
echo "test('cart')" > tests/cart.spec.ts; git add .; tick; git commit -qm "test: add cart tests"
run git switch main
echo "## Running" >> README.md; git add .; tick; git commit -qm "docs: how to run"
tick; run git merge --no-edit feature/cart
run git log --oneline --graph -5

echo; echo "===== CONFLICT ====="
run git switch -c feature/base-url
printf "baseURL: https://qa.shop.example.com\n" > env.txt; git add .; tick; git commit -qm "chore: qa url"
git switch -q main
git switch -q -c feature/base-url-2
printf "baseURL: https://staging.shop.example.com\n" > env.txt; git add .; tick; git commit -qm "chore: staging url"
git switch -q main
tick; git merge -q feature/base-url-2
tick; run git merge feature/base-url
run git status
run cat env.txt
printf "baseURL: https://staging.shop.example.com\n" > env.txt
run git add env.txt
tick; run git commit --no-edit
run git log --oneline -3

echo; echo "===== REBASE ====="
run git switch -c feature/checkout
echo "test('checkout')" > tests/checkout.spec.ts; git add .; tick; git commit -qm "test: add checkout tests"
git switch -q main
echo "x" > hotfix.txt; git add .; tick; git commit -qm "fix: hotfix on main"
git switch -q feature/checkout
tick; run git rebase main
run git log --oneline --graph -4

echo; echo "===== SQUASH ====="
git switch -q main
git switch -q -c feature/profile
for i in 1 2 3; do echo $i >> profile.txt; git add .; tick; git commit -qm "wip $i"; done
git switch -q main
run git merge --squash feature/profile
tick; run git commit -m "test: add profile tests"
run git log --oneline -2

echo; echo "===== STASH ====="
echo "half done" >> tests/login.spec.ts
run git stash push -m "login wip"
run git status --short
run git stash list
run git stash pop

git checkout -q -- tests/login.spec.ts
echo; echo "===== CHERRY-PICK ====="
git switch -q -c release/1.0 HEAD~3
git switch -q main
echo "fix" > locator-fix.txt; git add .; tick; git commit -qm "fix: stable locator for pay button"
FIX=$(git rev-parse --short HEAD)
git switch -q release/1.0
tick; run git cherry-pick $FIX
run git log --oneline -2

echo; echo "===== RESET ====="
git switch -q main
echo "test('orders')" > tests/orders.spec.ts; git add .; tick; git commit -qm "test: add orders tests"
echo "timeout: 90000" > config.txt; git add .; tick; git commit -qm "test: raise timeout to 90s"
run git log --oneline -3
run git reset --soft HEAD~1
run git status --short
tick; git commit -qm "test: raise timeout to 90s"
run git reset --mixed HEAD~1
run git status --short
git add .; tick; git commit -qm "test: raise timeout to 90s"
run git reset --hard HEAD~1
run git status --short
run cat config.txt
echo "scratch" > notes.tmp
run git reset --hard HEAD
run git status --short
run git clean -n
run git clean -f
run git log --oneline -2

echo; echo "===== REVERT ====="
run git revert --no-edit HEAD
run git log --oneline -3

echo; echo "===== REFLOG ====="
run git reset --hard HEAD~2
run git reflog -5
run git reset --hard "HEAD@{1}"
run git log --oneline -2

echo; echo "===== AMEND ====="
echo "a" > amend.txt; git add .; tick; git commit -qm "tset: add amend file"
tick; run git commit --amend -m "test: add amend file"
run git log --oneline -1

echo; echo "===== TAGS ====="
tick; run git tag -a v1.0.0 -m "Release 1.0.0"
run git tag
run git push origin v1.0.0
run git show --stat v1.0.0

echo; echo "===== FETCH vs PULL ====="
cd ..
run git clone -q origin.git bob
cd bob
echo "bob" > bob.txt; git add .; tick; git commit -qm "test: bob adds api test"; git push -q origin main
cd ../shop-tests
run git push origin main
run git fetch origin
run git status -sb
run git log --oneline main..origin/main
run git pull --no-rebase --no-edit origin main
