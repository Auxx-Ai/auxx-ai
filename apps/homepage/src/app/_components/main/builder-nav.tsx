// apps/homepage/src/app/_components/main/builder-nav.tsx
'use client'

import Link from 'next/link'
import { AppIcon } from '~/app/builder/_components/app-icon'
import { BUILDER_NAV, BUILDER_VIDEOS_HREF } from '~/app/builder/_data/nav'
import { TapeBand, TapeMark } from '~/components/tape-mark'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from '~/components/ui/navigation-menu'
import { cn } from '~/lib/utils'

/** The Builder pages' own desktop menu: one entry per app, then the videos. */
export function BuilderNavMenu() {
  return (
    <NavigationMenu
      delayDuration={150}
      skipDelayDuration={500}
      className='**:data-[slot=navigation-menu-viewport]:bg-[color-mix(in_oklch,var(--color-muted)_25%,var(--color-background))] **:data-[slot=navigation-menu-viewport]:top-4 **:data-[slot=navigation-menu-viewport]:rounded-2xl **:data-[slot=navigation-menu-viewport]:shadow-lg [--color-muted:color-mix(in_oklch,var(--color-foreground)_5%,transparent)] max-lg:hidden'>
      <NavigationMenuList>
        {BUILDER_NAV.map((group) =>
          group.links.length === 1 ? (
            <NavigationMenuItem key={group.app}>
              <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
                <Link href={group.href}>{group.name}</Link>
              </NavigationMenuLink>
            </NavigationMenuItem>
          ) : (
            <NavigationMenuItem key={group.app} value={group.app}>
              <NavigationMenuTrigger>
                <Link href={group.href}>{group.name}</Link>
              </NavigationMenuTrigger>
              <NavigationMenuContent className='origin-top p-1.5 backdrop-blur'>
                <div className='bg-card w-[34rem] overflow-hidden rounded-xl border'>
                  <div className='flex items-center gap-2 px-4 pt-3 pb-1 text-sm'>
                    <TapeMark app={group.app} className='size-5' />
                    <span className='font-medium'>Auxx {group.name}</span>
                    <span className='text-muted-foreground'>{group.tagline}</span>
                  </div>
                  <ul className='grid grid-cols-2 gap-1 p-2'>
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <NavigationMenuLink asChild>
                          <Link href={link.href} className='grid grid-cols-[auto_1fr] gap-3'>
                            <AppIcon id={link.icon} className='size-9' />
                            <div>
                              <div className='text-foreground text-sm font-medium'>{link.name}</div>
                              <p className='text-muted-foreground text-xs'>{link.description}</p>
                            </div>
                          </Link>
                        </NavigationMenuLink>
                      </li>
                    ))}
                  </ul>
                  <TapeBand apps={[group.app]} className='h-1.5' />
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>
          )
        )}
        <NavigationMenuItem>
          <NavigationMenuLink asChild className={navigationMenuTriggerStyle()}>
            <Link href={BUILDER_VIDEOS_HREF}>Videos</Link>
          </NavigationMenuLink>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  )
}

/** The same pages in the mobile menu, all visible under their app. */
export function BuilderMobileNav({ closeMenu }: { closeMenu: () => void }) {
  return (
    <nav className='max-h-[calc(100dvh-10rem)] w-full overflow-y-auto pt-4'>
      {BUILDER_NAV.map((group) => (
        <div key={group.app} className='border-b py-3'>
          <div className='flex items-center gap-2 text-sm font-medium'>
            <TapeMark app={group.app} className='size-5' />
            Auxx {group.name}
          </div>
          <ul className={cn('mt-2 grid gap-1', group.links.length > 1 && 'grid-cols-2')}>
            {group.links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} onClick={closeMenu} className='flex items-center gap-2 py-2'>
                  <AppIcon id={link.icon} className='size-6' />
                  {link.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <Link href={BUILDER_VIDEOS_HREF} onClick={closeMenu} className='block border-b py-4'>
        Videos
      </Link>
      <Link href='/' onClick={closeMenu} className='text-muted-foreground block py-4'>
        Back to auxx.Ai
      </Link>
    </nav>
  )
}
