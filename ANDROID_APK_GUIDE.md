# From Dev Studio — Android APK Build Guide (GitHub)

આ પ્રોજેક્ટમાં પૂરો **Android Studio / Gradle પ્રોજેક્ટ (`android/`)** અને ઓટોમેટિક **GitHub Actions APK બિલ્ડર (`.github/workflows/build-apk.yml`)** ઉમેરી દેવામાં આવ્યા છે.

## GitHub પરથી APK કેવી રીતે બનાવવી?

1. **AI Studio માંથી GitHub પર Push કરો** (નીચે આપેલા **GitHub** બટન પર ક્લિક કરીને તમારી repository પસંદ કરો).
2. GitHub પર તમારી repository ખોલીને ઉપરના **Actions** ટૅબમાં જાઓ.
3. ત્યાં **"Build Android APK"** workflow આપમેળે ચાલુ થશે (જો ન ચાલે તો `Run workflow` પર ક્લિક કરો).
4. આશરે 3–5 મિનિટમાં લીલો ટિક (✓) આવી જશે.
5. એ run પર ક્લિક કરો અને નીચે **Artifacts** વિભાગમાંથી **`FromDevStudio-debug-apk`** ડાઉનલોડ કરો.
6. ZIP અનઝિપ કરીને `app-debug.apk` તમારા Android ફોનમાં ઇન્સ્ટોલ કરો!

## મહત્વની નોંધ
- આ APK તમારી લાઇવ **From Dev Studio** એપને ચલાવે છે (જેથી Gemini API, OpenAI થંબનેલ અને Google Sign-In/YouTube ફીચર્સ સુરક્ષિત રીતે કામ કરે છે), અને ઇન્ટરનેટ ન હોય તો અંદર બિલ્ડ કરેલા ઑફલાઇન એસેટ્સ પર સ્વિચ થાય છે.
- જો તમે તમારી એપ કોઈ બીજા URL પર પબ્લિશ કરો, તો GitHub repository ના **Settings → Secrets and variables → Actions → Variables** માં `APP_URL` ઉમેરી દો (અથવા `Run workflow` વખતે URL નાખો).
- Android ફોનમાંથી સીધા વિડિયો/ફોટો અપલોડ કરવા અને 1280×720 હિન્દી થંબનેલને ફોનની **Gallery / Pictures/FromDevStudio** માં સેવ કરવાનો સપોર્ટ પહેલેથી જ ઉમેરેલો છે.
- `gradlew` વગર પણ GitHub Actions સીધું **Gradle 8.9 + Java 17** વાપરીને APK બિલ્ડ કરે છે, એટલે કોઈ missing-wrapper એરર નહીં આવે.
