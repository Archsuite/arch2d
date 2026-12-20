@echo off
npx sharp-cli -i public/logo.png -o public/icon_16.png resize 16 16
echo 16 done
npx sharp-cli -i public/logo.png -o public/icon_32.png resize 32 32
echo 32 done
npx sharp-cli -i public/logo.png -o public/icon_48.png resize 48 48
echo 48 done
npx sharp-cli -i public/logo.png -o public/icon_64.png resize 64 64
echo 64 done
echo All done.
