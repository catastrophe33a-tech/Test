# تجربة Blood

برنامج صغير مكتوب بلغة [Blood](https://github.com/anomalyco/blood): يقرأ نص الريل من `script.txt`، ويعدّ كلماته، ويقدّر مدة قراءته بالثواني.

**أسهل طريقة:** افتح جلسة Claude Code على هذا المستودع واكتب: `شغّل blood-trial`.

## التشغيل (Linux أو macOS)

```sh
curl -fsSL https://blood-lang.org/install.sh -o /tmp/blood-install.sh
sh /tmp/blood-install.sh --version 0.0.30
export PATH="$HOME/.blood/bin:$PATH"

cd blood-trial
blood test
blood run < script.txt
```

- رقم الإصدار مكتوب في الأمر لأن البحث عن "آخر إصدار" محجوب في جلسات Claude السحابية.
- السرعة 130 كلمة في الدقيقة، وهي تقدير. غيّرها في `words_per_minute` داخل `main.blood`.
- اللغة في مرحلة مبكرة جدًا (pre-alpha)، وقد يتوقف هذا الكود مع إصدار أحدث.
