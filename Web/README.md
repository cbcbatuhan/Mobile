This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Admin Console (Supabase Auth ile)

Yönetim konsolu artık ayrı bir JWT/şifre çiftine bağlı değildir; Supabase Auth oturumunu ve
`public.platform_admin_roles` tablosundaki kaydı kullanır.

Aşağıdaki ortam değişkenleri **artık kullanılmıyor**; tanımlı olsalar bile dikkate alınmazlar:

- `CONSOLE_ADMIN_EMAIL`
- `CONSOLE_ADMIN_PASSWORD`
- `CONSOLE_ADMIN_ROLES`
- `CONSOLE_JWT_SECRET`
- `CONSOLE_DEV_PASSWORD`

Konsolu açacak hesabın hazırlanması:

1. Standart kullanıcı kaydı veya Supabase Studio üzerinden hedef hesabı oluşturun.
2. Aynı `auth.users.id` için `public.profiles` satırı oluştuğunu doğrulayın.
3. SQL editöründe en az bir admin satırı ekleyin (super_admin örneği):

   ```sql
   insert into public.platform_admin_roles (user_id, role)
   select id, 'super_admin'::public.console_admin_role
   from public.profiles where email = 'admin@animabuddy.local';
   ```

4. `https://<host>/console/giris` adresinden Supabase e-posta + şifre ile giriş yapın.

Konsolu üretimde ayrı bir alt alana sabitlemek için `CONSOLE_REQUIRE_HOST` ortam değişkeni
(`admin.animabuddy.com` gibi) kullanılmaya devam eder.
