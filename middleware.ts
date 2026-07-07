import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

// Dashboard routes need a signed-in user. Meeting rooms and invite links stay
// public so guests can join with just a display name (like Zoom).
const isProtectedRoute = createRouteMatcher([
  '/',
  '/upcoming',
  '/previous',
  '/recordings',
  '/personal-room',
]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    const { userId, redirectToSignIn } = await auth();
    // Redirect signed-out users to the sign-in page (auth().protect() returns
    // a 404 for signed-out users in production, which we don't want here).
    if (!userId) {
      return redirectToSignIn({ returnBackUrl: req.url });
    }
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
