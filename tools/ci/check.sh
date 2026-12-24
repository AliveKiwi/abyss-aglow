#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."

npm ci
npm run check
npm run browser:install -- "$@"
npm run e2e:short
