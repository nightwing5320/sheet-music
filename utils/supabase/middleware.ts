// utils/supabase/middleware.ts
import { createServerClient } from '@supabase/ssr';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';

const UNAVAILABLE_HTML = `<!doctype html><html lang="zh-TW"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>暫時連不上</title>
<body style="font-family:-apple-system,sans-serif;text-align:center;padding:20vh 24px;background:#f4f5f7;color:#1e293b">
<h1 style="font-size:22px">暫時連不上樂譜庫</h1><p>請稍後再試一次</p>
<p><a href="" style="color:#2563eb">重新整理</a></p></body></html>`;

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isLoginPage = pathname.startsWith('/login');
  const isApi = pathname.startsWith('/api/');

  // Email 連結回呼（/auth/callback）需在未登入時也能存取，才能換取 session
  if (pathname.startsWith('/auth/')) {
    return supabaseResponse;
  }

  // 轉址時需帶上 supabaseResponse 的 cookie（例如刷新或清除的 session）
  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    const response = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
    return response;
  };

  // 檢查是否已通過管理員審核
  let isApproved = false;
  // 暫時連不上資料庫：不放行，但也不能當成未登入或未審核而把人登出
  let unavailable = isAuthRetryableFetchError(userError);
  if (user) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('is_approved')
      .eq('id', user.id)
      .single();
    isApproved = !!profile?.is_approved;
    // PGRST116：查無此帳號資料，屬於未審核；其他錯誤才是暫時連不上
    unavailable = !!profileError && profileError.code !== 'PGRST116';
  }

  if (unavailable) {
    if (isLoginPage) return supabaseResponse;
    if (isApi) return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
    return new NextResponse(UNAVAILABLE_HTML, {
      status: 503,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  // 已登入但尚未審核：登出並導回 /login（API 回傳 403）
  if (user && !isApproved) {
    await supabase.auth.signOut({ scope: 'local' });
    if (isApi) {
      return NextResponse.json({ error: 'Account pending approval' }, { status: 403 });
    }
    if (!isLoginPage) return redirectTo('/login');
    return supabaseResponse;
  }

  // 門禁邏輯：未登入且存取的不是 /login 頁面，API 回傳 401，頁面強制跳轉至 /login
  if (!user && !isLoginPage) {
    if (isApi) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return redirectTo('/login');
  }

  // 若已登入且嘗試進入 /login，自動重定向至樂譜庫首頁 /
  if (user && isLoginPage) {
    return redirectTo('/');
  }

  return supabaseResponse;
}