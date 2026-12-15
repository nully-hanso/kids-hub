# 틈틈의 세계 클라우드 설정 (Supabase)

가족 열쇠(로그인) 하나 + 프로필 여럿 구조예요. 아래 1~5는 엄마 아빠가 직접 하는 단계예요.
계정·비밀번호·약관 동의는 Claude가 대신하지 않아요.

## 1. 프로젝트 만들기
1. https://supabase.com/dashboard 에서 **New project**.
2. 이름: `teumteum` (아무거나 괜찮아요). 지역(Region): **Northeast Asia (Seoul)**.
3. **Database Password**는 엄마 아빠만 아는 곳에 적어 두세요. 앱에는 쓰지 않고 Claude에게도 알려 주지 마세요.
4. 요금제는 **Free**. 만들어지는 데 1~2분 걸려요.
5. 만들 때 "Enable Data API"가 보이면 켜 둔 채로 두세요.

## 2. 표 만들기
1. 왼쪽 **SQL Editor** → **New query**.
2. 이 폴더의 `setup.sql`을 통째로 붙여 넣고 **Run**.
3. "Success. No rows returned"가 나오면 끝이에요.

## 3. 가족 열쇠 만들기
앱 안에 "가입하기"를 두지 않으려고 Supabase 화면에서 직접 만들어요.
1. 왼쪽 **Authentication** → **Users** → **Add user** → **Create new user**.
2. 엄마 아빠가 실제로 쓰는 이메일과 새 비밀번호를 넣어요. **Auto Confirm User**를 켜요.
   - 이 비밀번호는 iPad·iPhone에서 처음 한 번 로그인할 때만 써요.
   - 이 비밀번호도 Claude에게 알려 주지 마세요.
3. 왼쪽 **Authentication** → **Sign In / Providers**(또는 Providers)에서 **Allow new users to sign up**을 꺼요.
   이제 다른 사람이 계정을 만들 수 없어요.

## 4. 앱 주소 알려 주기
**Authentication** → **URL Configuration**에서
- **Site URL**: `https://nully-hanso.github.io/kids-hub/`

## 5. 공개 값 두 개 알려 주기
**Project Settings**(톱니바퀴) → **Data API**(또는 API Keys)에서 두 값을 복사해 Claude에게 알려 주세요.
- **Project URL**: `https://xxxx.supabase.co`
- **공개 키**: `sb_publishable_`로 시작하는 것(없으면 `anon` `public` 키)

이 두 값은 앱에 들어가서 누구나 볼 수 있어도 되는 값이에요. 잠금(2번 SQL)이 가족 열쇠 없이는 아무것도 못 보게 막아요.
**`sb_secret_`이나 `service_role` 키는 절대 알려 주지 마세요.**
